import { randomBytes } from 'node:crypto';
import { minutesWorked } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenueWithWeeksOfHistory } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';
import { shiftsOfYearWeek } from './year-of-weeks.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-07-01';
const LAST_WEEK = '2026-06-22';
const WEEKS_OF_HISTORY = 14;
const BULK_WEEKS = ['2026-03-16', '2026-03-23', '2026-03-30', '2026-04-06', '2026-04-13', '2026-04-20'];
const WEEK_BEFORE_THEM = '2026-03-09';
const FIRST_VARIED_WEEK = '2026-04-27';

interface Rota {
  status: string;
  rows: { staffMemberId: string }[];
  shifts: { staffMemberId: string; startsAt: string; endsAt: string; roleId: string }[];
  restWarnings: { rule: string }[];
}

interface Week {
  weekStart: string;
  statuses: string[];
  shifts: number;
  minutes: number;
  everyoneWithAShiftHasARow: boolean;
  dailyRestWarnings: number;
  kitchenPorterShiftsInTheKitchen: number;
}

describe('seeding the busy Venue for the dev User: a year of Published history, written in bulk', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(`${TODAY}T12:00:00.000Z`);
  });

  afterEach(() => app.close());

  describe(`when it is seeded on Wednesday 1 July 2026 with ${WEEKS_OF_HISTORY} Weeks of history`, () => {
    let weeks: Week[];

    beforeEach(async () => {
      await reseedVenueOf(
        { db: app.db, staffLinkKey: randomBytes(32) },
        DEV_USER,
        seedBusyVenueWithWeeksOfHistory(WEEKS_OF_HISTORY),
        TODAY,
      );
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as { id: string }[];
      const getJson = async (path: string) =>
        (await app.request('GET', `/api/venues/${venue?.id}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as { id: string; name: string }[];
      const roles = (await getJson('/roles')) as { id: string; name: string }[];
      const rotasOf = (weekStart: string) =>
        Promise.all(
          departments.map(async ({ id, name }) => ({ ...((await getJson(`/departments/${id}/rotas/${weekStart}`)) as Rota), name })),
        );
      const kitchenPorter = roles.find(({ name }) => name === 'Kitchen Porter');
      weeks = await Promise.all(
        [WEEK_BEFORE_THEM, ...BULK_WEEKS, FIRST_VARIED_WEEK].map(async (weekStart) => {
          const rotas = await rotasOf(weekStart);
          const shifts = rotas.flatMap((rota) => rota.shifts).map((shift) => ({ ...shift, startsAt: new Date(shift.startsAt), endsAt: new Date(shift.endsAt) }));
          return {
            weekStart,
            statuses: rotas.map(({ status }) => status),
            shifts: shifts.length,
            minutes: minutesWorked(shifts),
            everyoneWithAShiftHasARow: rotas.every((rota) =>
              rota.shifts.every((shift) => rota.rows.some(({ staffMemberId }) => staffMemberId === shift.staffMemberId)),
            ),
            dailyRestWarnings: rotas.flatMap((rota) => rota.restWarnings).filter(({ rule }) => rule === 'daily_rest').length,
            kitchenPorterShiftsInTheKitchen:
              rotas.find(({ name }) => name === 'Kitchen')?.shifts.filter(({ roleId }) => roleId === kitchenPorter?.id).length ?? 0,
          };
        }),
      );
    });

    it("publishes both Departments for each Week the services do not seed, with the Shifts the year plans, each in its Role's Department", () => {
      expect(weeks.slice(1, -1)).toEqual(
        BULK_WEEKS.map((weekStart) => {
          const planned = shiftsOfYearWeek(weekStart, LAST_WEEK);
          return {
            weekStart,
            statuses: ['published', 'published'],
            shifts: planned.length,
            minutes: minutesWorked(planned),
            everyoneWithAShiftHasARow: true,
            dailyRestWarnings: 0,
            kitchenPorterShiftsInTheKitchen: planned.filter(({ role }) => role === 'Kitchen Porter').length,
          };
        }),
      );
    });

    it('leaves the Week before them empty, and the varied recent Weeks as the services seed them', () => {
      expect([weeks[0], weeks.at(-1)].map((week) => [week?.weekStart, week?.statuses, week?.shifts === 0])).toEqual([
        [WEEK_BEFORE_THEM, ['draft', 'draft'], true],
        [FIRST_VARIED_WEEK, ['published', 'published'], false],
      ]);
    });
  });
});
