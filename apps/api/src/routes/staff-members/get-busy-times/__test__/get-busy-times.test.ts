import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', email: 'other-owner@example.com' };
const EDITOR = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'editor@example.com' };
const VIEWER = { id: '6e0d8f2c-4b5a-4d39-8e7f-2f1a0b9c8d7e', email: 'viewer@example.com' };
const NO_ACCESS = { id: '7f1e9a3d-5c6b-4e4a-9f80-3a2b1c0d9e8f', email: 'no-access@example.com' };
const ARCHIVED_AT = new Date('2026-11-01T00:00:00.000Z');
const WEEK_START = '2026-11-16';
const PAT = { name: 'Pat Lee', role: 'Chef', email: 'pat@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_2 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T14:00:00.000Z' };
const SUNDAY_NIGHT_TO_MONDAY = { startsAt: '2026-11-15T20:00:00.000Z', endsAt: '2026-11-16T02:00:00.000Z' };
const TUESDAY_9_TO_2 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T14:00:00.000Z' };
const WEDNESDAY_9_TO_2 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T14:00:00.000Z' };

type BusyTimesPathArguments = { venueId: string; staffMemberId: string; date: string };

function busyTimesPath({ venueId, staffMemberId, date }: BusyTimesPathArguments) {
  return `/api/venues/${venueId}/staff-members/${staffMemberId}/busy-times/${date}`;
}

describe('GET /api/venues/:venueId/staff-members/:staffMemberId/busy-times/:date', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let pat: { id: string };

  async function busyTimesOn(date: string, as = OWNER) {
    response = await app.request('GET', busyTimesPath({ venueId: venue.id, staffMemberId: pat.id, date }), { as });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id,
    );
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    pat = await createActiveStaffMember(app.db, venue.id, PAT);
  });

  afterEach(() => app.close());

  describe('when Pat works Monday 9 to 2 in the Bar and Tuesday 9 to 2 in the Kitchen', () => {
    beforeEach(async () => {
      const barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      const kitchenRota = await createRotaFor(app.db, {
        venueId: venue.id,
        weekStart: WEEK_START,
        departmentId: kitchen.id,
      });
      await createShift(app.db, { rota: barRota, staffMemberId: pat.id, role: 'Bartender', ...MONDAY_9_TO_2 });
      await createShift(app.db, { rota: kitchenRota, staffMemberId: pat.id, ...TUESDAY_9_TO_2 });
    });

    describe('when the Owner asks about Monday', () => {
      beforeEach(async () => {
        await busyTimesOn('2026-11-16');
      });

      it('lists the Bar Shift and the Kitchen Shift of the next day as ids and times only', async () => {
        const { shifts } = (await response.json()) as { shifts: object[] };
        expect(shifts.map((shift) => Object.keys(shift).toSorted())).toEqual([
          ['endsAt', 'id', 'startsAt'],
          ['endsAt', 'id', 'startsAt'],
        ]);
      });

      it('responds with 200 and the times in order', async () => {
        const { shifts } = (await response.json()) as { shifts: { startsAt: string }[] };
        expect([response.status, shifts.map(({ startsAt }) => startsAt)]).toEqual([
          200,
          [MONDAY_9_TO_2.startsAt, TUESDAY_9_TO_2.startsAt],
        ]);
      });
    });

    describe('when the Owner asks about Wednesday', () => {
      beforeEach(async () => {
        await busyTimesOn('2026-11-18');
      });

      it('lists no Shifts', async () => {
        expect(await response.json()).toEqual({ shifts: [] });
      });
    });
  });

  describe('when Pat has a Shift from Sunday night into Monday, and one on Wednesday', () => {
    beforeEach(async () => {
      const kitchenRota = await createRotaFor(app.db, {
        venueId: venue.id,
        weekStart: '2026-11-09',
        departmentId: kitchen.id,
      });
      const nextRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      await createShift(app.db, { rota: kitchenRota, staffMemberId: pat.id, ...SUNDAY_NIGHT_TO_MONDAY });
      await createShift(app.db, { rota: nextRota, staffMemberId: pat.id, role: 'Bartender', ...WEDNESDAY_9_TO_2 });
      await busyTimesOn('2026-11-16');
    });

    it('lists the night before and leaves out the Shift two days on', async () => {
      const { shifts } = (await response.json()) as { shifts: { startsAt: string }[] };
      expect(shifts.map(({ startsAt }) => startsAt)).toEqual([SUNDAY_NIGHT_TO_MONDAY.startsAt]);
    });
  });

  describe('when a Shift of Pat was deleted, and a Shift belongs to Sam', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: kitchen.id });
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const deleted = await createShift(app.db, { rota, staffMemberId: pat.id, ...MONDAY_9_TO_2 });
      await app.db.shift.update({ where: { id: deleted.id }, data: { deletedAt: new Date(MONDAY_9_TO_2.startsAt) } });
      await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_2 });
      await busyTimesOn('2026-11-16');
    });

    it('lists neither', async () => {
      expect(await response.json()).toEqual({ shifts: [] });
    });
  });

  describe('when the Staff Member is archived', () => {
    beforeEach(async () => {
      const archived = await createArchivedStaffMember(app.db, venue.id, SAM);
      response = await app.request(
        'GET',
        busyTimesPath({ venueId: venue.id, staffMemberId: archived.id, date: '2026-11-16' }),
        { as: OWNER },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the date is not a date', () => {
    beforeEach(async () => {
      await busyTimesOn('2026-13-45');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe("when the Owner of another Venue asks about this Venue's Staff Member", () => {
    beforeEach(async () => {
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      await busyTimesOn('2026-11-16', OTHER_OWNER);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe("when the Owner asks for another Venue's Staff Member through their own Venue", () => {
    beforeEach(async () => {
      const anchor = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const stranger = await createActiveStaffMember(app.db, anchor.id, { ...SAM, role: 'Waiter' });
      response = await app.request(
        'GET',
        busyTimesPath({ venueId: venue.id, staffMemberId: stranger.id, date: '2026-11-16' }),
        { as: OWNER },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when Managers ask about a day Pat works in the Bar', () => {
    beforeEach(async () => {
      const barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      await createShift(app.db, { rota: barRota, staffMemberId: pat.id, role: 'Bartender', ...MONDAY_9_TO_2 });
      await createUser(app.db, EDITOR);
      await createUser(app.db, VIEWER);
      await createUser(app.db, NO_ACCESS);
      await createManagerFor(app.db, { userId: EDITOR.id, venueId: venue.id });
      await createManagerFor(app.db, { userId: VIEWER.id, venueId: venue.id });
      await createManagerFor(app.db, { userId: NO_ACCESS.id, venueId: venue.id });
      await giveDepartmentAccess(app.db, { userId: EDITOR.id, departmentId: kitchen.id, level: 'edit' });
      await giveDepartmentAccess(app.db, { userId: VIEWER.id, departmentId: kitchen.id, level: 'view' });
    });

    describe('when the Manager has Can edit on the Kitchen only', () => {
      beforeEach(async () => {
        await busyTimesOn('2026-11-16', EDITOR);
      });

      it('sees the Bar Shift as an id and times, with no Department or Role', async () => {
        const { shifts } = (await response.json()) as { shifts: object[] };
        expect([response.status, shifts.map((shift) => Object.keys(shift).toSorted())]).toEqual([
          200,
          [['endsAt', 'id', 'startsAt']],
        ]);
      });
    });

    describe('when the Manager has Can view on the Kitchen only', () => {
      beforeEach(async () => {
        await busyTimesOn('2026-11-16', VIEWER);
      });

      it('responds with 404, since they cannot edit a Rota', () => {
        expect(response.status).toBe(404);
      });
    });

    describe('when the Manager can edit only an archived Department', () => {
      beforeEach(async () => {
        const closed = await createDepartment(app.db, { venueId: venue.id, name: 'Closed', archivedAt: ARCHIVED_AT });
        await giveDepartmentAccess(app.db, { userId: NO_ACCESS.id, departmentId: closed.id, level: 'edit' });
        await busyTimesOn('2026-11-16', NO_ACCESS);
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });
    });

    describe('when the Manager has no access to any Department', () => {
      beforeEach(async () => {
        await busyTimesOn('2026-11-16', NO_ACCESS);
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });
    });
  });
});
