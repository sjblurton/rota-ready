import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK = '2026-11-16';
const MONDAY = '2026-11-16';
const WEDNESDAY = '2026-11-18';
const THURSDAY = '2026-11-19';
const SATURDAY = '2026-11-21';
const SUNDAY = '2026-11-22';
const SATURDAY_NIGHT_CLOSE = '2026-11-22T02:00:00.000Z';

interface DayCloses {
  date: string;
  closedDay: { closedBy: string; weekday?: number } | null;
  opensAt: string[];
  closesAt: string[];
}

interface DepartmentCloses {
  departmentId: string;
  closeDownMinutes: number;
  days: DayCloses[];
}

describe("GET a Rota with each Department's closes", () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let closes: DepartmentCloses[];

  function departmentPath(departmentId: string) {
    return `/api/venues/${venue.id}/departments/${departmentId}`;
  }

  function setHours(departmentId: string, weekdays: number[], periods: object[]) {
    return app.request('PUT', `${departmentPath(departmentId)}/opening-hours`, {
      as: OWNER,
      body: { weekdays, periods },
    });
  }

  type DayOfArguments = { departmentId: string; date: string };

  function dayOf({ departmentId, date }: DayOfArguments) {
    return closes.find((close) => close.departmentId === departmentId)?.days.find((day) => day.date === date);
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
    await setHours(
      kitchen.id,
      [1, 2, 3, 4, 5],
      [
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '18:00', closesAt: '22:00' },
      ],
    );
    await setHours(kitchen.id, [6], [{ opensAt: '18:00', closesAt: '02:00' }]);
    await setHours(bar.id, [1], [{ opensAt: '12:00', closesAt: '23:00' }]);
    await app.request('POST', `/api/venues/${venue.id}/special-days`, {
      as: OWNER,
      body: { date: WEDNESDAY, note: 'Quiz night', periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
    });
    await app.request('POST', `/api/venues/${venue.id}/special-days`, {
      as: OWNER,
      body: { date: THURSDAY, note: 'Staff party', periods: [] },
    });
  });

  afterEach(() => app.close());

  describe("when the Owner opens the Kitchen's Rota", () => {
    beforeEach(async () => {
      const response = await app.request('GET', `${departmentPath(kitchen.id)}/rotas/${WEEK}`, { as: OWNER });
      closes = ((await response.json()) as { closes: DepartmentCloses[] }).closes;
    });

    it('sends the closes of every Department, each with its Close-down Time', () => {
      expect(closes.map(({ departmentId, closeDownMinutes }) => [departmentId, closeDownMinutes])).toEqual([
        [kitchen.id, 30],
        [bar.id, 60],
      ]);
    });

    it('sends a close for each day of the Week', () => {
      expect(closes.map(({ days }) => days.length)).toEqual([7, 7]);
    });

    it("gives an ordinary Monday both of the Kitchen's closes, lunch then dinner", () => {
      expect(dayOf({ departmentId: kitchen.id, date: MONDAY })).toEqual({
        date: MONDAY,
        closedDay: null,
        opensAt: ['12:00', '18:00'],
        closesAt: ['2026-11-16T15:00:00.000Z', '2026-11-16T22:00:00.000Z'],
      });
    });

    it('gives the Bar its own Monday close', () => {
      expect(dayOf({ departmentId: bar.id, date: MONDAY })?.closesAt).toEqual(['2026-11-16T23:00:00.000Z']);
    });

    it("gives Wednesday the Special Day's close instead of the usual ones", () => {
      expect(dayOf({ departmentId: kitchen.id, date: WEDNESDAY })).toEqual({
        date: WEDNESDAY,
        closedDay: null,
        opensAt: ['18:00'],
        closesAt: ['2026-11-18T21:00:00.000Z'],
      });
    });

    it('marks Thursday closed by its Special Day, with no close', () => {
      expect(dayOf({ departmentId: kitchen.id, date: THURSDAY })).toEqual({
        date: THURSDAY,
        closedDay: { closedBy: 'specialDay' },
        opensAt: [],
        closesAt: [],
      });
    });

    it("gives Saturday's overnight close on Sunday morning", () => {
      expect(dayOf({ departmentId: kitchen.id, date: SATURDAY })?.closesAt).toEqual([SATURDAY_NIGHT_CLOSE]);
    });

    it("marks Sunday closed every week, still ending Saturday night's Shifts at its close", () => {
      expect(dayOf({ departmentId: kitchen.id, date: SUNDAY })).toEqual({
        date: SUNDAY,
        closedDay: { closedBy: 'usualWeek', weekday: 7 },
        opensAt: [],
        closesAt: [SATURDAY_NIGHT_CLOSE],
      });
    });
  });
});
