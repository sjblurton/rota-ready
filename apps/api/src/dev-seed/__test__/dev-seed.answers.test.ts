import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const LAST_WEEK = '2025-12-29';
const THIS_WEEK = '2026-01-05';

interface RotaShift {
  response: string;
  coverRequest?: { reason: string | null };
  changed: boolean;
  added?: true;
  untilClose: boolean;
  startsAt: string;
  endsAt: string;
}

interface Rota {
  shifts: RotaShift[];
  removedShifts: unknown[];
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its answers', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let lastWeek: Rota[];
    let thisWeek: Rota[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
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

    it('has every Shift Seen last Week, and mixes answers and cover requests this Week with one Changed, one Removed and one new Shift among Overnight and Until Close Shifts', () => {
      const shifts = thisWeek.flatMap((rota) => rota.shifts);
      expect({
        lastWeekResponses: new Set(lastWeek.flatMap((rota) => rota.shifts).map(({ response }) => response)),
        thisWeekResponses: new Set(shifts.map(({ response }) => response)),
        askedForCover: shifts.some(({ coverRequest }) => coverRequest?.reason === "Can't make it, sorry"),
        changed: shifts.filter(({ changed }) => changed).length,
        added: shifts.filter(({ added }) => added).length,
        removed: thisWeek.flatMap((rota) => rota.removedShifts).length,
        untilClose: shifts.some(({ untilClose }) => untilClose),
        overnight: shifts.some(({ startsAt, endsAt }) => startsAt.slice(0, 10) !== endsAt.slice(0, 10)),
      }).toEqual({
        lastWeekResponses: new Set(['confirmed']),
        thisWeekResponses: new Set(['confirmed', 'pending']),
        askedForCover: true,
        changed: 2,
        added: 1,
        removed: 1,
        untilClose: true,
        overnight: true,
      });
    });
  });
});
