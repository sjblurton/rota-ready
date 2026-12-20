import { randomBytes } from 'node:crypto';
import {
  unavailableClashDays,
  unavailableOfStaffMember,
  type UnavailableDate,
  type UnavailableEveryWeek,
} from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from '#src/dev-seed/seed-busy-venue.js';
import { reseedVenueOf } from '#src/dev-seed/reseed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const SUNDAY = '2026-01-11';
const SUNDAY_NOON = '2026-01-11T12:00:00.000Z';
const NEXT_WEEK = '2026-01-12';

interface Rota {
  shifts: { staffMemberId: string; startsAt: string; endsAt: string }[];
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: seeded late in the Week', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
  });

  afterEach(() => app.close());

  describe("when it is seeded on a Sunday, after this Week's Wednesday and Thursday have ended", () => {
    let unavailableDates: UnavailableDate[];
    let aisha: { id: string } | undefined;
    let clashDays: string[];

    beforeEach(async () => {
      app.setClock(SUNDAY_NOON);
      await reseedVenueOf(
        { db: app.db, staffLinkKey: randomBytes(32) },
        { owner: DEV_USER, seedVenue: seedBusyVenue, today: SUNDAY },
      );
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const getJson = async (path: string) =>
        (await app.request('GET', `/api/venues/${venue.id}${path}`, { as: DEV_USER })).json();
      unavailableDates = (await getJson('/unavailable-dates')) as UnavailableDate[];
      const everyWeek = (await getJson('/unavailable-every-week')) as UnavailableEveryWeek[];
      const staffMembers = (await getJson('/staff-members')) as { id: string; name: string }[];
      aisha = staffMembers.find(({ name }) => name === 'Aisha Khan');
      const departments = (await getJson('/departments')) as { id: string }[];
      const rotas = (await Promise.all(
        departments.map(({ id }) => getJson(`/departments/${id}/rotas/${NEXT_WEEK}`)),
      )) as Rota[];
      clashDays = rotas
        .flatMap(({ shifts }) => shifts)
        .flatMap(({ staffMemberId, startsAt, endsAt }) =>
          unavailableClashDays(
            { startsAt: new Date(startsAt), endsAt: new Date(endsAt) },
            unavailableOfStaffMember(staffMemberId, { dates: unavailableDates, everyWeek }),
            'Europe/London',
          ),
        );
    });

    it("seeds no Unavailable date that has already ended, moves Aisha's Wednesday and Thursday off into next Week, and still leaves only one Shift next Week on an Unavailable day", () => {
      expect({
        endedDates: unavailableDates.filter(({ lastDate }) => lastDate < SUNDAY),
        aishaDates: unavailableDates
          .filter(({ staffMemberId }) => staffMemberId === aisha?.id)
          .map(({ firstDate, lastDate }) => [firstDate, lastDate]),
        clashDays,
      }).toEqual({
        endedDates: [],
        aishaDates: [
          ['2026-01-12', '2026-01-12'],
          ['2026-01-14', '2026-01-15'],
        ],
        clashDays: [NEXT_WEEK],
      });
    });
  });
});
