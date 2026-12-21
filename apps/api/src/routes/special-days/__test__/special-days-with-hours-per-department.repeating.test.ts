import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const THIS_WEEK = '2026-11-16';
const THIS_MONDAY = '2026-11-16';
const NEXT_MONDAY = '2026-11-23';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const NEXT_YEAR = '2027-11-16';
const NEXT_YEARS_WEEK = '2027-11-15';
const LATE_PERIODS = [{ opensAt: '12:00', closesAt: '01:00' }];

interface RotaShift {
  id: string;
  endsAt: string;
  noCloseTime: boolean;
}

interface Rota {
  shifts: RotaShift[];
  closedDates: string[];
}

describe('Special Days with their own hours per Department: repeating and copying', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };

  function venuePath(path: string) {
    return `/api/venues/${venue.id}${path}`;
  }

  type DepartmentWeek = { departmentId: string; weekStart?: string };

  function rotaPath({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return venuePath(`/departments/${departmentId}/rotas/${weekStart}`);
  }

  async function rotaOf({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return (await (await app.request('GET', rotaPath({ departmentId, weekStart }), { as: OWNER })).json()) as Rota;
  }

  type AddUntilCloseShiftArguments = { departmentId: string; staffMemberId: string };

  async function addUntilCloseShift({ departmentId, staffMemberId }: AddUntilCloseShiftArguments) {
    const added = await app.request('POST', `${rotaPath({ departmentId })}/shifts`, {
      as: OWNER,
      body: { staffMemberId, startsAt: THIS_MONDAY_18_00, untilClose: true },
    });
    return (await added.json()) as RotaShift;
  }

  type SetHoursArguments = { departmentId: string; closesAt: string };

  function setHours({ departmentId, closesAt }: SetHoursArguments) {
    return app.request('PUT', venuePath(`/departments/${departmentId}/opening-hours`), {
      as: OWNER,
      body: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt }] },
    });
  }

  function addSpecialDay(body: object) {
    return app.request('POST', venuePath('/special-days'), {
      as: OWNER,
      body: { date: THIS_MONDAY, note: null, periods: LATE_PERIODS, ...body },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-10T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
      closeDownMinutes: 30,
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar', closeDownMinutes: 60 });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    await setHours({ departmentId: kitchen.id, closesAt: '22:00' });
    await setHours({ departmentId: bar.id, closesAt: '23:00' });
    await addUntilCloseShift({ departmentId: kitchen.id, staffMemberId: sam.id });
    await addUntilCloseShift({ departmentId: bar.id, staffMemberId: alex.id });
  });

  afterEach(() => app.close());

  describe("when the Owner closes the Kitchen next Monday and copies last Week into each Department's next Week", () => {
    let skipped: unknown[];

    beforeEach(async () => {
      await addSpecialDay({ date: NEXT_MONDAY, departments: [{ departmentId: kitchen.id, hours: 'closed' }] });
      skipped = [];
      for (const department of [kitchen, bar]) {
        const copied = await app.request(
          'POST',
          `${rotaPath({ departmentId: department.id, weekStart: NEXT_MONDAY })}/copy-last-week`,
          { as: OWNER },
        );
        skipped.push(((await copied.json()) as { skippedShifts: number }).skippedShifts);
      }
    });

    it("skips the Kitchen's Until Close Shift and copies the Bar's", () => {
      expect(skipped).toEqual([1, 0]);
    });
  });

  describe('when the Owner closes the Kitchen on the date every year', () => {
    let specialDay: { id: string };

    beforeEach(async () => {
      response = await addSpecialDay({
        departments: [{ departmentId: kitchen.id, hours: 'closed' }],
        repeatsEveryYear: true,
      });
      specialDay = (await response.json()) as { id: string };
    });

    it("marks next year's date closed on the Kitchen's Rota only", async () => {
      expect([
        (await rotaOf({ departmentId: kitchen.id, weekStart: NEXT_YEARS_WEEK })).closedDates,
        (await rotaOf({ departmentId: bar.id, weekStart: NEXT_YEARS_WEEK })).closedDates,
      ]).toEqual([[NEXT_YEAR], []]);
    });

    describe('when the Owner opens the Kitchen next year only', () => {
      beforeEach(async () => {
        await app.request('POST', venuePath('/special-days'), {
          as: OWNER,
          body: { date: NEXT_YEAR, note: null, periods: LATE_PERIODS, departments: [] },
        });
      });

      it("leaves next year's date open on the Kitchen's Rota", async () => {
        expect((await rotaOf({ departmentId: kitchen.id, weekStart: NEXT_YEARS_WEEK })).closedDates).toEqual([]);
      });
    });

    describe('when, after it has passed, the Owner keeps the Kitchen open from now on', () => {
      beforeEach(async () => {
        app.setClock('2027-01-04T10:00:00.000Z');
        await app.request('PUT', venuePath(`/special-days/${specialDay.id}`), {
          as: OWNER,
          body: { date: NEXT_YEAR, note: null, periods: LATE_PERIODS, departments: [], repeatsEveryYear: true },
        });
      });

      it("keeps this year's date closed on the Kitchen's Rota", async () => {
        expect((await rotaOf({ departmentId: kitchen.id })).closedDates).toEqual([THIS_MONDAY]);
      });

      it("leaves next year's date open on the Kitchen's Rota", async () => {
        expect((await rotaOf({ departmentId: kitchen.id, weekStart: NEXT_YEARS_WEEK })).closedDates).toEqual([]);
      });
    });
  });
});
