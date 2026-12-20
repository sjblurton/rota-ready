import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const PREVIOUS_WEEK_START = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

interface RotaBody {
  restWarnings: unknown[];
}

type RotaPathArguments = { venueId: string; departmentId: string; weekStart: string };

function rotaPath({ venueId, departmentId, weekStart }: RotaPathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${weekStart}`;
}

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart rest warnings', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let kitchenRota: { id: string; venueId: string };
  let barRota: { id: string; venueId: string };
  let sam: { id: string };

  type RestWarningsOfArguments = { departmentId: string; weekStart?: string };

  async function restWarningsOf({ departmentId, weekStart = WEEK_START }: RestWarningsOfArguments) {
    const response = await app.request('GET', rotaPath({ venueId: venue.id, departmentId, weekStart }), { as: OWNER });
    return ((await response.json()) as RotaBody).restWarnings;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-02T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchenRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: kitchen.id });
    barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
  });

  afterEach(() => app.close());

  describe('when Sam has 12 hours between Shifts and two days off', () => {
    beforeEach(async () => {
      await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T12:00:00.000Z',
        endsAt: '2026-11-16T22:00:00.000Z',
      });
      await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T10:00:00.000Z',
        endsAt: '2026-11-17T18:00:00.000Z',
      });
    });

    it('returns no rest warnings', async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id })).toEqual([]);
    });
  });

  describe("when Sam's Tuesday Shift starts 10 hours after Monday's ends", () => {
    let tuesday: { id: string };

    beforeEach(async () => {
      await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T15:00:00.000Z',
        endsAt: '2026-11-16T23:00:00.000Z',
      });
      tuesday = await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00.000Z',
        endsAt: '2026-11-17T17:00:00.000Z',
      });
    });

    it("warns on Tuesday's Shift, naming Monday's times and no Department", async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id })).toEqual([
        {
          rule: 'daily_rest',
          shiftId: tuesday.id,
          restMinutes: 600,
          otherShiftComes: 'before',
          otherShift: {
            startsAt: '2026-11-16T15:00:00.000Z',
            endsAt: '2026-11-16T23:00:00.000Z',
            untilClose: false,
            department: null,
          },
        },
      ]);
    });
  });

  describe("when Sam's Monday Shift starts 7 hours after the previous Week's Sunday Overnight Shift", () => {
    let sunday: { id: string };
    let monday: { id: string };

    beforeEach(async () => {
      const previousRota = await createRotaFor(app.db, {
        venueId: venue.id,
        weekStart: PREVIOUS_WEEK_START,
        departmentId: kitchen.id,
      });
      sunday = await createShift(app.db, {
        rota: previousRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-15T18:00:00.000Z',
        endsAt: '2026-11-16T02:00:00.000Z',
      });
      monday = await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
    });

    it("warns on Monday's Shift, naming the Sunday Shift before it", async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id })).toEqual([
        expect.objectContaining({
          shiftId: monday.id,
          restMinutes: 420,
          otherShiftComes: 'before',
          otherShift: expect.objectContaining({ startsAt: '2026-11-15T18:00:00.000Z' }),
        }),
      ]);
    });

    it("warns on the previous Week's Sunday Shift, naming the Monday Shift after it", async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id, weekStart: PREVIOUS_WEEK_START })).toEqual([
        expect.objectContaining({
          shiftId: sunday.id,
          restMinutes: 420,
          otherShiftComes: 'after',
          otherShift: expect.objectContaining({ startsAt: '2026-11-16T09:00:00.000Z' }),
        }),
      ]);
    });
  });

  describe("when Sam's Tuesday Kitchen Shift starts 10 hours after a Monday Bar Shift", () => {
    let barMonday: { id: string };
    let kitchenTuesday: { id: string };

    beforeEach(async () => {
      barMonday = await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T15:00:00.000Z',
        endsAt: '2026-11-16T23:00:00.000Z',
        role: 'Bartender',
      });
      kitchenTuesday = await createShift(app.db, {
        rota: kitchenRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00.000Z',
        endsAt: '2026-11-17T17:00:00.000Z',
      });
    });

    it("warns on Kitchen's Tuesday Shift, naming Bar", async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id })).toEqual([
        expect.objectContaining({
          shiftId: kitchenTuesday.id,
          otherShiftComes: 'before',
          otherShift: expect.objectContaining({ department: 'Bar' }),
        }),
      ]);
    });

    it("warns on Bar's Monday Shift, naming Kitchen", async () => {
      expect(await restWarningsOf({ departmentId: bar.id })).toEqual([
        expect.objectContaining({
          shiftId: barMonday.id,
          otherShiftComes: 'after',
          otherShift: expect.objectContaining({ department: 'Kitchen' }),
        }),
      ]);
    });
  });

  describe('when Sam works 09:00–17:00 every day of the Week, Sunday in Bar', () => {
    beforeEach(async () => {
      for (const date of ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21']) {
        await createShift(app.db, {
          rota: kitchenRota,
          staffMemberId: sam.id,
          startsAt: `${date}T09:00:00.000Z`,
          endsAt: `${date}T17:00:00.000Z`,
        });
      }
      await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-22T09:00:00.000Z',
        endsAt: '2026-11-22T17:00:00.000Z',
        role: 'Bartender',
      });
    });

    it('warns that Sam has no 24-hour break, the longest being 16 hours', async () => {
      expect(await restWarningsOf({ departmentId: kitchen.id })).toEqual([
        { rule: 'weekly_rest', staffMemberId: sam.id, longestRestMinutes: 960 },
      ]);
    });
  });
});
