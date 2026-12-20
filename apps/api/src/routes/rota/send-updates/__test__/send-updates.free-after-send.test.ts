import { plan, type SendUpdatesResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const KIM = { name: 'Kim Lee', role: 'Bar', email: 'kim@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = {
  startsAt: '2026-11-18T09:00:00.000Z',
  endsAt: '2026-11-18T17:00:00.000Z',
};
const THURSDAY_9_TO_5 = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
};

async function rotaPath(db: Db, venueId: string) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}`;
}

type SendUpdatesPathArguments = { venueId: string; weekStart?: string };

async function sendUpdatesPath(db: Db, { venueId, weekStart = WEEK_START }: SendUpdatesPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/send-updates`;
}

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  async function shiftPath(shiftId: string) {
    return `${await rotaPath(app.db, ownVenue.id)}/shifts/${shiftId}`;
  }

  async function moveShift(shiftId: string, body: object) {
    return app.request('PATCH', await shiftPath(shiftId), { as: OWNER, body });
  }

  async function publish(venueId: string) {
    await app.request('POST', `${await rotaPath(app.db, venueId)}/publish`, { as: OWNER });
    app.outbox.sent.length = 0;
  }

  async function sendUpdates(venue = ownVenue) {
    response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: venue.id }), { as: OWNER });
    return (await response.json()) as OwnerNotifiesSendUpdatesResult;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
  });

  afterEach(() => app.close());

  describe('when Sam, Jo, Alex and Kim were notified about their Shifts', () => {
    let sam: { id: string };
    let jo: { id: string };
    let alex: { id: string };
    let kim: { id: string };
    let samsMonday: { id: string };
    let josTuesday: { id: string };

    beforeEach(async () => {
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      alex = await createActiveStaffMember(app.db, ownVenue.id, ALEX);
      kim = await createActiveStaffMember(app.db, ownVenue.id, KIM);
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      josTuesday = await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: alex.id, ...WEDNESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: kim.id, ...THURSDAY_9_TO_5 });
      await publish(ownVenue.id);
    });

    describe("when the Owner moves Sam's Monday Shift an hour later and reassigns Jo's Tuesday Shift to Alex", () => {
      beforeEach(async () => {
        await moveShift(samsMonday.id, { staffMemberId: sam.id, ...MONDAY_10_TO_5 });
        await moveShift(josTuesday.id, { staffMemberId: alex.id, ...TUESDAY_9_TO_5 });
      });

      describe('when the Owner sends updates', () => {
        let result: OwnerNotifiesSendUpdatesResult;

        beforeEach(async () => {
          result = await sendUpdates();
        });

        describe('when the Owner opens the Week', () => {
          beforeEach(async () => {
            response = await app.request('GET', await rotaPath(app.db, ownVenue.id), { as: OWNER });
          });

          it('shows no Changed or Removed Shifts', async () => {
            const { shifts, removedShifts } = (await response.json()) as {
              shifts: { changed: boolean }[];
              removedShifts: unknown[];
            };
            expect([shifts.map(({ changed }) => changed), removedShifts]).toEqual([[false, false, false, false], []]);
          });
        });

        it("keeps the times Sam was notified of before as the Monday Shift's previous times", async () => {
          expect(
            await app.db.shift.findUniqueOrThrow({
              where: { id: samsMonday.id },
              select: { previousStaffMemberId: true, previousStartsAt: true, previousEndsAt: true },
            }),
          ).toEqual({
            previousStaffMemberId: sam.id,
            previousStartsAt: new Date(MONDAY_9_TO_5.startsAt),
            previousEndsAt: new Date(MONDAY_9_TO_5.endsAt),
          });
        });

        describe('when the Owner sends updates again with nothing new', () => {
          beforeEach(async () => {
            result = await sendUpdates();
          });

          it('lists no Staff Members to notify', () => {
            expect(result.staffMembers).toEqual([]);
          });
        });
      });
    });
  });
});
