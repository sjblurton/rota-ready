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
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
  untilClose: false,
};
const MONDAY_10_TO_5 = {
  startsAt: '2026-11-16T10:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
  untilClose: false,
};
const TUESDAY_9_TO_5 = {
  startsAt: '2026-11-17T09:00:00.000Z',
  endsAt: '2026-11-17T17:00:00.000Z',
  untilClose: false,
};
const WEDNESDAY_9_TO_5 = {
  startsAt: '2026-11-18T09:00:00.000Z',
  endsAt: '2026-11-18T17:00:00.000Z',
  untilClose: false,
};
const THURSDAY_9_TO_5 = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
  untilClose: false,
};

async function rotaPath(db: Db, venueId: string) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}`;
}

type SendUpdatesPathArguments = { venueId: string; weekStart?: string };

async function sendUpdatesPath(db: Db, { venueId, weekStart = WEEK_START }: SendUpdatesPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/send-updates`;
}

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

function namesIn({ staffMembers }: OwnerNotifiesSendUpdatesResult) {
  return staffMembers.map(({ name }) => name);
}

function updatesFor({ staffMembers }: OwnerNotifiesSendUpdatesResult, name: string) {
  return staffMembers.find((each) => each.name === name)?.updates;
}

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

  async function staffLinkTokenOf(staffMemberId: string) {
    const link = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    return token;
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

        it('responds with 200 and the Staff Members for the Owner to notify', () => {
          expect([response.status, result.notifiedBy]).toEqual([200, 'owner']);
        });

        it('lists Alex, Jo and Sam to notify, by name', () => {
          expect(result.staffMembers.map(({ staffMemberId, name }) => ({ staffMemberId, name }))).toEqual([
            { staffMemberId: alex.id, name: 'Alex Smith' },
            { staffMemberId: jo.id, name: 'Jo Bloggs' },
            { staffMemberId: sam.id, name: 'Sam Jones' },
          ]);
        });

        it('does not list Kim, whose Shift is unchanged', () => {
          expect(namesIn(result)).not.toContain('Kim Lee');
        });

        it('sends no email', () => {
          expect(app.outbox.sent).toEqual([]);
        });

        describe("when Sam's Staff Link is looked up", () => {
          let samsStaffLinkToken: string;

          beforeEach(async () => {
            samsStaffLinkToken = await staffLinkTokenOf(sam.id);
          });

          it("gives Sam's Staff Link token", () => {
            expect(result.staffMembers.find(({ name }) => name === 'Sam Jones')?.staffLinkToken).toBe(
              samsStaffLinkToken,
            );
          });
        });

        it("says Sam's Monday Shift changed, with its new times and what it was", () => {
          expect(updatesFor(result, 'Sam Jones')).toEqual([
            { kind: 'changed', ...MONDAY_10_TO_5, previous: MONDAY_9_TO_5 },
          ]);
        });

        it("says Jo's Tuesday Shift was removed", () => {
          expect(updatesFor(result, 'Jo Bloggs')).toEqual([{ kind: 'removed', ...TUESDAY_9_TO_5 }]);
        });

        it('says Alex has the new Tuesday Shift only, not the unchanged Wednesday one', () => {
          expect(updatesFor(result, 'Alex Smith')).toEqual([{ kind: 'added', ...TUESDAY_9_TO_5 }]);
        });
      });
    });
  });
});
