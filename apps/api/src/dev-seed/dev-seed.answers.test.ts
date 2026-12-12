import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const LAST_WEEK = '2025-12-29';
const THIS_WEEK = '2026-01-05';

interface RotaShift {
  response: string;
  changed: boolean;
  untilClose: boolean;
  startsAt: string;
  endsAt: string;
}

interface Rota {
  shifts: RotaShift[];
  removedShifts: unknown[];
}

describe('seeding the busy Venue for the dev User: its answers', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let lastWeek: Rota[];
    let thisWeek: Rota[];

    beforeEach(async () => {
      await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as { id: string }[];
      const venuePath = `/api/venues/${venue?.id}`;
      const departments = (await (await app.request('GET', `${venuePath}/departments`, { as: DEV_USER })).json()) as {
        id: string;
      }[];
      [lastWeek, thisWeek] = (await Promise.all(
        [LAST_WEEK, THIS_WEEK].map((weekStart) =>
          Promise.all(
            departments.map(
              async ({ id }) =>
                (await (
                  await app.request('GET', `${venuePath}/departments/${id}/rotas/${weekStart}`, { as: DEV_USER })
                ).json()) as Rota,
            ),
          ),
        ),
      )) as [Rota[], Rota[]];
    });

    it('answers every Shift last Week, and mixes answers this Week with one Changed and one Removed Shift among Overnight and Until Close Shifts', () => {
      const shifts = thisWeek.flatMap((rota) => rota.shifts);
      expect({
        lastWeekResponses: new Set(lastWeek.flatMap((rota) => rota.shifts).map(({ response }) => response)),
        thisWeekResponses: new Set(shifts.map(({ response }) => response)),
        changed: shifts.filter(({ changed }) => changed).length,
        removed: thisWeek.flatMap((rota) => rota.removedShifts).length,
        untilClose: shifts.some(({ untilClose }) => untilClose),
        overnight: shifts.some(({ startsAt, endsAt }) => startsAt.slice(0, 10) !== endsAt.slice(0, 10)),
      }).toEqual({
        lastWeekResponses: new Set(['confirmed', 'declined']),
        thisWeekResponses: new Set(['confirmed', 'declined', 'pending']),
        changed: 1,
        removed: 1,
        untilClose: true,
        overnight: true,
      });
    });
  });
});
