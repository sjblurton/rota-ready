import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const LAST_WEEK = '2026-11-09';
const WEEK_START = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const SUNDAY_INTO_MONDAY = { startsAt: '2026-11-15T18:00:00.000Z', endsAt: '2026-11-16T02:00:00.000Z' };
const SUNDAY_9_TO_11PM = { startsAt: '2026-11-22T15:00:00.000Z', endsAt: '2026-11-22T23:00:00.000Z' };
const NEXT_MONDAY_7_TO_3 = { startsAt: '2026-11-23T07:00:00.000Z', endsAt: '2026-11-23T15:00:00.000Z' };
const MONDAY_10_TO_6 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T18:00:00.000Z' };
const SUNDAY_3PM_TO_11PM = { startsAt: '2026-11-15T15:00:00.000Z', endsAt: '2026-11-15T23:00:00.000Z' };
const MONDAY_7_TO_5 = { startsAt: '2026-11-16T07:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY_1_TO_9AM = { startsAt: '2026-11-17T01:00:00.000Z', endsAt: '2026-11-17T09:00:00.000Z' };
const TUESDAY_2_TO_10AM = { startsAt: '2026-11-17T02:00:00.000Z', endsAt: '2026-11-17T10:00:00.000Z' };
const EARLY_MONDAY = { startsAt: '2026-11-16T01:00:00.000Z', endsAt: '2026-11-16T09:00:00.000Z' };

type SavedTimes = { startsAt: string; endsAt: string };
type Times = { startsAt: string; endsAt?: string; untilClose?: boolean };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rest-warnings', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };
  let kitchenRota: Awaited<ReturnType<typeof createRotaFor>>;

  async function shiftInBar(weekStart: string, times: SavedTimes) {
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart, departmentId: bar.id });
    await createShift(app.db, { rota, staffMemberId: sam.id, role: 'Bartender', ...times });
  }

  async function shiftInKitchen(times: SavedTimes) {
    return createShift(app.db, { rota: kitchenRota, staffMemberId: sam.id, ...times });
  }

  async function preview(times: Times, { shiftId, as = OWNER }: { shiftId?: string; as?: typeof OWNER } = {}) {
    response = await app.request(
      'POST',
      `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}/rest-warnings`,
      { as, body: { staffMemberId: sam.id, ...times, shiftId } },
    );
  }

  async function warnings() {
    return ((await response.json()) as { restWarnings: object[] }).restWarnings;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id,
    );
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchenRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: kitchen.id });
  });

  afterEach(() => app.close());

  describe('when Sam, with no row in the Kitchen, finished in the Bar at 2am on Monday, in last Week', () => {
    beforeEach(async () => {
      await shiftInBar(LAST_WEEK, SUNDAY_INTO_MONDAY);
      await preview(MONDAY_9_TO_5);
    });

    it('warns of the short rest, naming the Bar Shift', async () => {
      expect(await warnings()).toEqual([
        {
          restMinutes: 420,
          otherShiftComes: 'before',
          otherShift: { ...SUNDAY_INTO_MONDAY, untilClose: false, department: 'Bar' },
        },
      ]);
    });
  });

  describe('when Sam starts in the Bar 8 hours after a Sunday Shift, in next Week', () => {
    beforeEach(async () => {
      await shiftInBar(NEXT_WEEK, NEXT_MONDAY_7_TO_3);
      await preview(SUNDAY_9_TO_11PM);
    });

    it('warns of the short rest before it', async () => {
      expect(await warnings()).toEqual([
        {
          restMinutes: 480,
          otherShiftComes: 'after',
          otherShift: { ...NEXT_MONDAY_7_TO_3, untilClose: false, department: 'Bar' },
        },
      ]);
    });
  });

  describe('when the new times overlap another Shift', () => {
    beforeEach(async () => {
      await shiftInBar(LAST_WEEK, SUNDAY_INTO_MONDAY);
      await preview(EARLY_MONDAY);
    });

    it('gives no rest warning', async () => {
      expect(await warnings()).toEqual([]);
    });
  });

  describe('when a saved Shift is being changed', () => {
    let shiftId: string;

    beforeEach(async () => {
      await shiftInBar(LAST_WEEK, SUNDAY_INTO_MONDAY);
      const shift = await createShift(app.db, { rota: kitchenRota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      shiftId = shift.id;
      await preview(MONDAY_10_TO_6, { shiftId });
    });

    it('measures the new times, not the saved ones', async () => {
      expect(await warnings()).toMatchObject([{ restMinutes: 480 }]);
    });

    describe('and is then saved with them', () => {
      let previewed: object[];

      beforeEach(async () => {
        previewed = await warnings();
        const week = `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
        await app.request('PATCH', `${week}/shifts/${shiftId}`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_10_TO_6 },
        });
        response = await app.request('GET', week, { as: OWNER });
      });

      it('gives the warning it gave before saving', async () => {
        expect(await warnings()).toMatchObject(previewed);
      });
    });
  });

  describe('when Sam has Kitchen Shifts on the Sunday before and early on Tuesday', () => {
    describe('and Monday would end 9 hours before the Tuesday one', () => {
      beforeEach(async () => {
        await shiftInKitchen(TUESDAY_2_TO_10AM);
        await preview(MONDAY_9_TO_5);
      });

      it('warns of the short rest after it, with no Department named', async () => {
        expect(await warnings()).toEqual([
          {
            restMinutes: 540,
            otherShiftComes: 'after',
            otherShift: { ...TUESDAY_2_TO_10AM, untilClose: false, department: null },
          },
        ]);
      });
    });

    describe('and Monday would start 8 hours after one and end 8 hours before the other', () => {
      beforeEach(async () => {
        const lastRota = await createRotaFor(app.db, {
          venueId: venue.id,
          weekStart: LAST_WEEK,
          departmentId: kitchen.id,
        });
        await createShift(app.db, { rota: lastRota, staffMemberId: sam.id, ...SUNDAY_3PM_TO_11PM });
        await shiftInKitchen(TUESDAY_1_TO_9AM);
        await preview(MONDAY_7_TO_5);
      });

      it('warns of both', async () => {
        expect(await warnings()).toMatchObject([
          { restMinutes: 480, otherShiftComes: 'before' },
          { restMinutes: 480, otherShiftComes: 'after' },
        ]);
      });
    });
  });

  describe('when an Until Close Shift kept an end later than the Kitchen now closes', () => {
    let shiftId: string;
    const startsAt = MONDAY_9_TO_5.startsAt;

    beforeEach(async () => {
      await app.db.openingPeriod.createMany({
        data: [
          {
            venueId: venue.id,
            departmentId: kitchen.id,
            weekday: 1,
            opensAt: new Date('1970-01-01T09:00:00Z'),
            closesAt: new Date('1970-01-01T17:00:00Z'),
          },
        ],
      });
      const shift = await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt,
        endsAt: '2026-11-16T23:00:00.000Z',
        untilClose: true,
      });
      shiftId = shift.id;
      await shiftInKitchen(TUESDAY_2_TO_10AM);
    });

    describe('and nothing about its times is changed', () => {
      beforeEach(async () => {
        await preview({ startsAt, untilClose: true }, { shiftId });
      });

      it('measures the rest from the saved end', async () => {
        expect(await warnings()).toMatchObject([{ restMinutes: 180, otherShiftComes: 'after' }]);
      });
    });

    describe('and its Start is changed', () => {
      beforeEach(async () => {
        await preview({ startsAt: MONDAY_10_TO_6.startsAt, untilClose: true }, { shiftId });
      });

      it("measures the rest from today's closing time", async () => {
        expect(await warnings()).toMatchObject([{ restMinutes: 480, otherShiftComes: 'after' }]);
      });
    });
  });

  describe("when the Owner asks about another Venue's Staff Member", () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const anchor = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      sam = await createActiveStaffMember(app.db, anchor.id, { ...SAM, role: 'Waiter' });
      await preview(MONDAY_9_TO_5);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Owner of another Venue asks', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      await preview(MONDAY_9_TO_5, { as: OTHER_OWNER });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when a Manager who can edit the Kitchen asks', () => {
    beforeEach(async () => {
      await shiftInBar(LAST_WEEK, SUNDAY_INTO_MONDAY);
      await createUser(app.db, EDITOR);
      await createManagerFor(app.db, { userId: EDITOR.id, venueId: venue.id });
      await giveDepartmentAccess(app.db, { userId: EDITOR.id, departmentId: kitchen.id, level: 'edit' });
      await preview(MONDAY_9_TO_5, { as: EDITOR });
    });

    it('is told nothing', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
