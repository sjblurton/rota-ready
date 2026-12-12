import { randomBytes } from 'node:crypto';
import {
  unavailableClashDays,
  unavailableOfStaffMember,
  type UnavailableDate,
  type UnavailableEveryWeek,
} from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const NEXT_WEEK = '2026-01-12';

interface Rota {
  shifts: { staffMemberId: string; startsAt: string; endsAt: string }[];
}

describe('seeding the busy Venue for the dev User: Unavailable time over Shifts', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let clashDays: string[];

    beforeEach(async () => {
      await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as { id: string }[];
      const venuePath = `/api/venues/${venue?.id}`;
      const getJson = async (path: string) =>
        (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as { id: string }[];
      const rotas = (await Promise.all(
        departments.map(({ id }) => getJson(`/departments/${id}/rotas/${NEXT_WEEK}`)),
      )) as Rota[];
      const unavailable = {
        dates: (await getJson('/unavailable-dates')) as UnavailableDate[],
        everyWeek: (await getJson('/unavailable-every-week')) as UnavailableEveryWeek[],
      };
      clashDays = rotas
        .flatMap(({ shifts }) => shifts)
        .flatMap(({ staffMemberId, startsAt, endsAt }) =>
          unavailableClashDays(
            { startsAt: new Date(startsAt), endsAt: new Date(endsAt) },
            unavailableOfStaffMember(staffMemberId, unavailable),
            'Europe/London',
          ),
        );
    });

    it('leaves one Shift next Week on an Unavailable day, so the Edit Shift dialog warns about it', () => {
      expect(clashDays).toEqual([NEXT_WEEK]);
    });
  });
});
