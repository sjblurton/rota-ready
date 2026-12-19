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
const OTHER_OWNER = { id: '8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f', email: 'other@example.com' };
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

describe('Special Days with their own hours per Department', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let samsShift: RotaShift;
  let alexsShift: RotaShift;

  function venuePath(path: string) {
    return `/api/venues/${venue.id}${path}`;
  }

  function rotaPath(department: { id: string }, weekStart = THIS_WEEK) {
    return venuePath(`/departments/${department.id}/rotas/${weekStart}`);
  }

  async function rotaOf(department: { id: string }, weekStart = THIS_WEEK) {
    return (await (await app.request('GET', rotaPath(department, weekStart), { as: OWNER })).json()) as Rota;
  }

  async function shiftOf(department: { id: string }, shift: { id: string }) {
    return (await rotaOf(department)).shifts.find(({ id }) => id === shift.id);
  }

  async function addUntilCloseShift(department: { id: string }, staffMemberId: string) {
    const added = await app.request('POST', `${rotaPath(department)}/shifts`, {
      as: OWNER,
      body: { staffMemberId, startsAt: THIS_MONDAY_18_00, untilClose: true },
    });
    return (await added.json()) as RotaShift;
  }

  function setHours(department: { id: string }, closesAt: string) {
    return app.request('PUT', venuePath(`/departments/${department.id}/opening-hours`), {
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
    venue = await createVenueFor(app.db, OWNER, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
      closeDownMinutes: 30,
    });
    kitchen = await firstDepartmentOf(app.db, venue);
    bar = await createDepartment(app.db, { venue, name: 'Bar', closeDownMinutes: 60 });
    await createRole(app.db, { venue, name: 'Chef', department: kitchen });
    await createRole(app.db, { venue, name: 'Bartender', department: bar });
    const sam = await createActiveStaffMember(app.db, venue, SAM);
    const alex = await createActiveStaffMember(app.db, venue, ALEX);
    await setHours(kitchen, '22:00');
    await setHours(bar, '23:00');
    samsShift = await addUntilCloseShift(kitchen, sam.id);
    alexsShift = await addUntilCloseShift(bar, alex.id);
  });

  afterEach(() => app.close());

  describe('when the Owner opens the Venue late on Monday but keeps the Kitchen on its usual Opening Hours', () => {
    let specialDay: { id: string };

    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'usual' }] });
      specialDay = (await response.clone().json()) as { id: string };
    });

    it('saves the Kitchen as keeping its usual Opening Hours', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({ periods: LATE_PERIODS, departments: [{ departmentId: kitchen.id, hours: 'usual' }] }),
      ]);
    });

    it("leaves Monday open on the Kitchen's Rota", async () => {
      expect((await rotaOf(kitchen)).closedDates).toEqual([]);
    });

    it("keeps a close time on the Kitchen's Until Close Shift", async () => {
      expect((await shiftOf(kitchen, samsShift))?.noCloseTime).toBe(false);
    });

    it("ends the Kitchen's Until Close Shift at its usual close and the Bar's at the late close", async () => {
      expect([(await shiftOf(kitchen, samsShift))?.endsAt, (await shiftOf(bar, alexsShift))?.endsAt]).toEqual([
        '2026-11-16T22:30:00.000Z',
        '2026-11-17T02:00:00.000Z',
      ]);
    });

    describe('when the Owner edits it so the Kitchen follows the Special Day too', () => {
      beforeEach(async () => {
        response = await app.request('PUT', venuePath(`/special-days/${specialDay.id}`), {
          as: OWNER,
          body: { date: THIS_MONDAY, note: null, periods: LATE_PERIODS, departments: [] },
        });
      });

      it("moves the Kitchen's Until Close Shift to the late close", async () => {
        expect((await shiftOf(kitchen, samsShift))?.endsAt).toBe('2026-11-17T01:30:00.000Z');
      });
    });
  });

  describe('when the Owner closes the Kitchen on Monday and opens the Bar late', () => {
    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'closed' }] });
    });

    it("marks Monday closed on the Kitchen's Rota only", async () => {
      expect([(await rotaOf(kitchen)).closedDates, (await rotaOf(bar)).closedDates]).toEqual([[THIS_MONDAY], []]);
    });

    it("ends the Bar's Until Close Shift at the late close", async () => {
      expect((await shiftOf(bar, alexsShift))?.endsAt).toBe('2026-11-17T02:00:00.000Z');
    });

    it("marks the Kitchen's Until Close Shift as having no close time", async () => {
      expect((await shiftOf(kitchen, samsShift))?.noCloseTime).toBe(true);
    });

    it('lists the Special Day with the Kitchen closed', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([
        expect.objectContaining({ date: THIS_MONDAY, departments: [{ departmentId: kitchen.id, hours: 'closed' }] }),
      ]);
    });
  });

  describe('when the Owner gives the Kitchen its own hours on the Special Day', () => {
    beforeEach(async () => {
      response = await addSpecialDay({
        departments: [{ departmentId: kitchen.id, hours: 'open', periods: [{ opensAt: '12:00', closesAt: '20:00' }] }],
      });
    });

    it("ends the Kitchen's Until Close Shift at the Kitchen's own close", async () => {
      expect((await shiftOf(kitchen, samsShift))?.endsAt).toBe('2026-11-16T20:30:00.000Z');
    });
  });

  describe("when the Owner gives a Department its own hours but doesn't choose any", () => {
    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'open', periods: [] }] });
    });

    it('refuses it', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the Owner names the same Department twice', () => {
    beforeEach(async () => {
      response = await addSpecialDay({
        departments: [
          { departmentId: kitchen.id, hours: 'closed' },
          { departmentId: kitchen.id, hours: 'usual' },
        ],
      });
    });

    it('refuses it', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the Owner names a Department of another Venue', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
      const otherKitchen = await firstDepartmentOf(app.db, otherVenue);
      response = await addSpecialDay({ departments: [{ departmentId: otherKitchen.id, hours: 'closed' }] });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('adds no Special Day', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([]);
    });
  });

  describe('when the Owner edits a Special Day to name a Department of another Venue', () => {
    beforeEach(async () => {
      const added = (await (await addSpecialDay({ departments: [] })).json()) as { id: string };
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
      const otherKitchen = await firstDepartmentOf(app.db, otherVenue);
      response = await app.request('PUT', venuePath(`/special-days/${added.id}`), {
        as: OWNER,
        body: {
          date: THIS_MONDAY,
          note: null,
          periods: [],
          departments: [{ departmentId: otherKitchen.id, hours: 'usual' }],
        },
      });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the Special Day as it was', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([expect.objectContaining({ periods: LATE_PERIODS, departments: [] })]);
    });
  });

  describe("when the Owner closes the Kitchen next Monday and copies last Week into each Department's next Week", () => {
    let skipped: unknown[];

    beforeEach(async () => {
      await addSpecialDay({ date: NEXT_MONDAY, departments: [{ departmentId: kitchen.id, hours: 'closed' }] });
      skipped = [];
      for (const department of [kitchen, bar]) {
        const copied = await app.request('POST', `${rotaPath(department, NEXT_MONDAY)}/copy-last-week`, { as: OWNER });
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
        (await rotaOf(kitchen, NEXT_YEARS_WEEK)).closedDates,
        (await rotaOf(bar, NEXT_YEARS_WEEK)).closedDates,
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
        expect((await rotaOf(kitchen, NEXT_YEARS_WEEK)).closedDates).toEqual([]);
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
        expect((await rotaOf(kitchen)).closedDates).toEqual([THIS_MONDAY]);
      });

      it("leaves next year's date open on the Kitchen's Rota", async () => {
        expect((await rotaOf(kitchen, NEXT_YEARS_WEEK)).closedDates).toEqual([]);
      });
    });
  });
});
