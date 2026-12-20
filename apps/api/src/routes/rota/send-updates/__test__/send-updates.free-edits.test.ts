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
    let kimsThursday: { id: string };

    beforeEach(async () => {
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      alex = await createActiveStaffMember(app.db, ownVenue.id, ALEX);
      kim = await createActiveStaffMember(app.db, ownVenue.id, KIM);
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: alex.id, ...WEDNESDAY_9_TO_5 });
      kimsThursday = await createShift(app.db, { rota, staffMemberId: kim.id, ...THURSDAY_9_TO_5 });
      await publish(ownVenue.id);
    });

    describe('when nothing has changed since', () => {
      beforeEach(async () => {
        response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
      });

      it('responds with 200 and no Staff Members for the Owner to notify', async () => {
        expect([response.status, await response.json()]).toEqual([200, { notifiedBy: 'owner', staffMembers: [] }]);
      });
    });

    describe("when only the notes on Sam's Monday Shift change", () => {
      let result: OwnerNotifiesSendUpdatesResult;

      beforeEach(async () => {
        await moveShift(samsMonday.id, { staffMemberId: sam.id, ...MONDAY_9_TO_5, notes: 'Lock up' });
        result = await sendUpdates();
      });

      it('lists no Staff Members to notify', () => {
        expect(result.staffMembers).toEqual([]);
      });
    });

    describe("when the Owner moves Sam's Monday Shift to Tuesday", () => {
      let result: OwnerNotifiesSendUpdatesResult;

      beforeEach(async () => {
        await moveShift(samsMonday.id, { staffMemberId: sam.id, ...TUESDAY_9_TO_5 });
        result = await sendUpdates();
      });

      it("says Sam's Shift changed from Monday to Tuesday", () => {
        expect(updatesFor(result, 'Sam Jones')).toEqual([
          { kind: 'changed', ...TUESDAY_9_TO_5, previous: MONDAY_9_TO_5 },
        ]);
      });
    });

    describe("when the Owner deletes Kim's Thursday Shift and sends updates", () => {
      let result: OwnerNotifiesSendUpdatesResult;

      beforeEach(async () => {
        await app.request('DELETE', await shiftPath(kimsThursday.id), { as: OWNER });
        result = await sendUpdates();
      });

      it('lists only Kim to notify, not Sam, Jo or Alex, whose Shifts are unchanged', () => {
        expect(namesIn(result)).toEqual(['Kim Lee']);
      });

      it("says Kim's Thursday Shift was removed", () => {
        expect(updatesFor(result, 'Kim Lee')).toEqual([{ kind: 'removed', ...THURSDAY_9_TO_5 }]);
      });

      describe('when the Owner opens the Week', () => {
        beforeEach(async () => {
          response = await app.request('GET', await rotaPath(app.db, ownVenue.id), { as: OWNER });
        });

        it('shows no Removed Shifts', async () => {
          expect(((await response.json()) as { removedShifts: unknown[] }).removedShifts).toEqual([]);
        });
      });
    });

    describe('when the Owner adds a Shift for Kim and sends updates', () => {
      let result: OwnerNotifiesSendUpdatesResult;

      beforeEach(async () => {
        await app.request('POST', `${await rotaPath(app.db, ownVenue.id)}/shifts`, {
          as: OWNER,
          body: { staffMemberId: kim.id, ...MONDAY_9_TO_5 },
        });
        result = await sendUpdates();
      });

      it('says Kim has a new Monday Shift', () => {
        expect(updatesFor(result, 'Kim Lee')).toEqual([{ kind: 'added', ...MONDAY_9_TO_5 }]);
      });
    });
  });
});
