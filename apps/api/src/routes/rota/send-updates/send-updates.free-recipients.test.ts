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

async function rotaPath(db: Db, venue: { id: string }) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${WEEK_START}`;
}

async function sendUpdatesPath(db: Db, venue: { id: string }, weekStart = WEEK_START) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${weekStart}/send-updates`;
}

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

function namesIn({ staffMembers }: OwnerNotifiesSendUpdatesResult) {
  return staffMembers.map(({ name }) => name);
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  async function shiftPath(shift: { id: string }) {
    return `${await rotaPath(app.db, ownVenue)}/shifts/${shift.id}`;
  }

  async function moveShift(shift: { id: string }, body: object) {
    return app.request('PATCH', await shiftPath(shift), { as: OWNER, body });
  }

  async function publish(venue: { id: string }) {
    await app.request('POST', `${await rotaPath(app.db, venue)}/publish`, { as: OWNER });
    app.outbox.sent.length = 0;
  }

  async function sendUpdates(venue = ownVenue) {
    response = await app.request('POST', await sendUpdatesPath(app.db, venue), { as: OWNER });
    return (await response.json()) as OwnerNotifiesSendUpdatesResult;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, {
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
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      jo = await createActiveStaffMember(app.db, ownVenue, JO);
      alex = await createActiveStaffMember(app.db, ownVenue, ALEX);
      kim = await createActiveStaffMember(app.db, ownVenue, KIM);
      const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
      samsMonday = await createShift(app.db, { rota, staffMember: sam, ...MONDAY_9_TO_5 });
      josTuesday = await createShift(app.db, { rota, staffMember: jo, ...TUESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMember: alex, ...WEDNESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMember: kim, ...THURSDAY_9_TO_5 });
      await publish(ownVenue);
    });

    describe("when the Owner moves Sam's Monday Shift an hour later and reassigns Jo's Tuesday Shift to Alex", () => {
      beforeEach(async () => {
        await moveShift(samsMonday, { staffMemberId: sam.id, ...MONDAY_10_TO_5 });
        await moveShift(josTuesday, { staffMemberId: alex.id, ...TUESDAY_9_TO_5 });
      });

      describe('when Jo is archived before the Owner sends updates', () => {
        let result: OwnerNotifiesSendUpdatesResult;

        beforeEach(async () => {
          await app.request('POST', `/api/venues/${ownVenue.id}/staff-members/${jo.id}/archive`, {
            as: OWNER,
          });
          result = await sendUpdates();
        });

        it('lists only Alex and Sam to notify', () => {
          expect(namesIn(result)).toEqual(['Alex Smith', 'Sam Jones']);
        });
      });

      describe('when the Owner sends updates from two tabs at once', () => {
        let results: OwnerNotifiesSendUpdatesResult[];

        beforeEach(async () => {
          const responses = await Promise.all([
            app.request('POST', await sendUpdatesPath(app.db, ownVenue), { as: OWNER }),
            app.request('POST', await sendUpdatesPath(app.db, ownVenue), { as: OWNER }),
          ]);
          results = (await Promise.all(responses.map((each) => each.json()))) as OwnerNotifiesSendUpdatesResult[];
        });

        it('lists each affected Staff Member to notify once, across both tabs', () => {
          expect(results.flatMap(namesIn).sort()).toEqual(['Alex Smith', 'Jo Bloggs', 'Sam Jones']);
        });
      });
    });
  });
});
