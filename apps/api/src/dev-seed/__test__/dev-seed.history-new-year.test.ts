import { randomBytes } from 'node:crypto';
import { addDays } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from '#src/dev-seed/seed-busy-venue.js';
import { reseedVenueOf } from '#src/dev-seed/reseed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const STAFF_ON_THE_ROTA = 11;

interface RotaShift {
  staffMemberId: string;
  startsAt: string;
}

interface Rota {
  status: string;
  closedDates: string[];
  shifts: RotaShift[];
}

interface Week {
  weekStart: string;
  statuses: string[];
  closedDates: string[][];
  shifts: RotaShift[];
}

function weeksBefore(weekStart: string, count: number) {
  return Array.from({ length: count }, (_, index) => addDays(weekStart, -7 * (count - index)));
}

function shiftsOn(week: Week, date: string) {
  return week.shifts.filter(({ startsAt }) => startsAt.slice(0, 10) === date).length;
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its Rota history in the first Week of January', () => {
  let app: TestApp;
  let venuePath: string;

  async function getJson(path: string) {
    return (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
  }

  async function seedOn(today: string) {
    app.setClock(`${today}T12:00:00.000Z`);
    await reseedVenueOf(
      { db: app.db, staffLinkKey: randomBytes(32) },
      { owner: DEV_USER, seedVenue: seedBusyVenue, today },
    );
    const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
    venuePath = `/api/venues/${venue.id}`;
  }

  async function weeksOf(weekStarts: string[]): Promise<Week[]> {
    const departments = (await getJson('/departments')) as { id: string }[];
    return Promise.all(
      weekStarts.map(async (weekStart) => {
        const rotas = (await Promise.all(
          departments.map(({ id }) => getJson(`/departments/${id}/rotas/${weekStart}`)),
        )) as Rota[];
        return {
          weekStart,
          statuses: rotas.map(({ status }) => status),
          closedDates: rotas.map(({ closedDates }) => closedDates),
          shifts: rotas.flatMap(({ shifts }) => shifts),
        };
      }),
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
  });

  afterEach(() => app.close());

  describe('when it is seeded in the first Week of January, so last Christmas is among the 8 Weeks', () => {
    let history: Week[];

    beforeEach(async () => {
      await seedOn('2026-01-07');
      history = await weeksOf(weeksBefore('2026-01-05', 8));
    });

    it('publishes the 8 Weeks before this Week, the Christmas Week among them closed on Christmas Day', () => {
      const christmasWeek = history.find(({ weekStart }) => weekStart === '2025-12-22');
      expect({
        statuses: new Set(history.flatMap(({ statuses }) => statuses)),
        closedOnChristmasDay: christmasWeek?.closedDates.map((dates) => dates.includes('2025-12-25')),
        christmasDay: christmasWeek && shiftsOn(christmasWeek, '2025-12-25'),
        boxingDay: christmasWeek && shiftsOn(christmasWeek, '2025-12-26'),
      }).toEqual({
        statuses: new Set(['published']),
        closedOnChristmasDay: [true, true],
        christmasDay: 0,
        boxingDay: STAFF_ON_THE_ROTA,
      });
    });
  });
});
