import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const LAST_WEEK = '2025-12-29';
const THIS_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const WEEK_AFTER = '2026-01-19';

interface Rota {
  status: string;
  shifts: unknown[];
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its Weeks', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let weeks: { weekStart: string; statuses: string[]; shifts: number }[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
      const departments = (await (await app.request('GET', `${venuePath}/departments`, { as: DEV_USER })).json()) as {
        id: string;
      }[];
      weeks = await Promise.all(
        [LAST_WEEK, THIS_WEEK, NEXT_WEEK, WEEK_AFTER].map(async (weekStart) => {
          const rotas = await Promise.all(
            departments.map(
              async ({ id }) =>
                (await (
                  await app.request('GET', `${venuePath}/departments/${id}/rotas/${weekStart}`, { as: DEV_USER })
                ).json()) as Rota,
            ),
          );
          return {
            weekStart,
            statuses: rotas.map(({ status }) => status),
            shifts: rotas.flatMap(({ shifts }) => shifts).length,
          };
        }),
      );
    });

    it('dates the Weeks from today: last, this and next Week Published, the Week after a Draft', () => {
      expect(weeks).toEqual([
        { weekStart: LAST_WEEK, statuses: ['published', 'published'], shifts: 45 },
        { weekStart: THIS_WEEK, statuses: ['published', 'published'], shifts: 45 },
        { weekStart: NEXT_WEEK, statuses: ['published', 'published'], shifts: 45 },
        { weekStart: WEEK_AFTER, statuses: ['draft', 'draft'], shifts: 45 },
      ]);
    });
  });
});
