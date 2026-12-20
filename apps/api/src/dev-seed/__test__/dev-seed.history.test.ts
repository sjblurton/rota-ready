import { randomBytes } from 'node:crypto';
import { addDays, weekDays } from '@rota-ready/shared';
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

function govUkWith(bankHolidays: { title: string; date: string }[]) {
  const division = (name: string) => ({
    division: name,
    events: bankHolidays.map((bankHoliday) => ({ ...bankHoliday, notes: '', bunting: true })),
  });
  return {
    'england-and-wales': division('england-and-wales'),
    scotland: division('scotland'),
    'northern-ireland': division('northern-ireland'),
  };
}

function weeksBefore(weekStart: string, count: number) {
  return Array.from({ length: count }, (_, index) => addDays(weekStart, -7 * (count - index)));
}

function shiftsOn(week: Week, date: string) {
  return week.shifts.filter(({ startsAt }) => startsAt.slice(0, 10) === date).length;
}

function rotaPattern({ weekStart, shifts }: Week) {
  const days = weekDays(weekStart);
  return shifts
    .map(({ staffMemberId, startsAt }) => `${staffMemberId} on day ${days.indexOf(startsAt.slice(0, 10))}`)
    .toSorted()
    .join(',');
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its Rota history', () => {
  let app: TestApp;
  let venuePath: string;

  async function getJson(path: string) {
    return (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
  }

  async function copyBankHolidaysFromGovUk() {
    await getJson('/bank-holidays');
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
    app.govUk.answerWith(
      govUkWith([
        { title: 'Christmas Day', date: '2025-12-25' },
        { title: 'Boxing Day', date: '2025-12-26' },
        { title: 'Christmas Day', date: '2026-12-25' },
        { title: 'Boxing Day', date: '2026-12-28' },
      ]),
    );
  });

  afterEach(() => app.close());

  describe('when it is seeded early in December', () => {
    const thisWeek = '2026-11-30';
    let history: Week[];
    let christmasWeek: Week;
    let specialDays: unknown;
    let offOverChristmas: unknown;

    beforeEach(async () => {
      await seedOn('2026-12-02');
      history = await weeksOf(weeksBefore(thisWeek, 8));
      [christmasWeek] = (await weeksOf(['2025-12-22'])) as [Week];
      await copyBankHolidaysFromGovUk();
      specialDays = await getJson('/special-days');
      const staffMembers = (await getJson('/staff-members')) as { id: string; name: string }[];
      const unavailableDates = (await getJson('/unavailable-dates')) as {
        staffMemberId: string;
        firstDate: string;
        lastDate: string;
        note: string | null;
      }[];
      offOverChristmas = unavailableDates
        .filter(({ firstDate, lastDate }) => firstDate <= '2026-12-25' && lastDate >= '2026-12-25')
        .map(({ staffMemberId, firstDate, lastDate, note }) => ({
          name: staffMembers.find(({ id }) => id === staffMemberId)?.name,
          firstDate,
          lastDate,
          note,
        }));
    });

    it("publishes 8 different Weeks and last year's Christmas Week, closes Christmas Day every year, and puts Liam on Holiday for Christmas", () => {
      expect({
        history: {
          statuses: new Set(history.flatMap(({ statuses }) => statuses)),
          patterns: new Set(history.map(rotaPattern)).size,
          kitchenClosed: history.map(({ closedDates }) => closedDates[0]),
          busierAtTheWeekend: history.map(
            (week) =>
              shiftsOn(week, addDays(week.weekStart, 4)) + shiftsOn(week, addDays(week.weekStart, 5)) >
              shiftsOn(week, week.weekStart) + shiftsOn(week, addDays(week.weekStart, 1)),
          ),
        },
        lastChristmas: {
          statuses: christmasWeek.statuses,
          closedOnChristmasDay: christmasWeek.closedDates.map((dates) => dates.includes('2025-12-25')),
          christmasEve: shiftsOn(christmasWeek, '2025-12-24'),
          christmasDay: shiftsOn(christmasWeek, '2025-12-25'),
          boxingDay: shiftsOn(christmasWeek, '2025-12-26'),
        },
        specialDays,
        offOverChristmas,
      }).toEqual({
        history: {
          statuses: new Set(['published']),
          patterns: 8,
          kitchenClosed: history.map(({ weekStart }) => [weekStart]),
          busierAtTheWeekend: history.map(() => true),
        },
        lastChristmas: {
          statuses: ['published', 'published'],
          closedOnChristmasDay: [true, true],
          christmasEve: STAFF_ON_THE_ROTA,
          christmasDay: 0,
          boxingDay: STAFF_ON_THE_ROTA,
        },
        specialDays: expect.arrayContaining([
          expect.objectContaining({
            date: '2026-12-25',
            periods: [],
            repeatsEveryYear: true,
            followsBankHoliday: { title: 'Christmas Day', dates: ['2026-12-25'] },
          }),
        ]),
        offOverChristmas: [{ name: 'Liam Byrne', firstDate: '2026-12-21', lastDate: '2026-12-27', note: 'Holiday' }],
      });
    });
  });
});
