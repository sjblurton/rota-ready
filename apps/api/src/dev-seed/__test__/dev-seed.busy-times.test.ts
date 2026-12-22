import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const NEXT_WEDNESDAY = '2026-01-14';

allowSlowHooks();

describe('seeding the busy Venue for the dev User: a Shift in another Department', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let shifts: { startsAt: string; endsAt: string }[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
      const staff = (await (await app.request('GET', `${venuePath}/staff-members`, { as: DEV_USER })).json()) as {
        id: string;
        name: string;
      }[];
      const kit = staff.find(({ name }) => name === 'Kit Morgan') ?? { id: 'missing' };
      const response = await app.request('GET', `${venuePath}/staff-members/${kit.id}/busy-times/${NEXT_WEDNESDAY}`, {
        as: DEV_USER,
      });
      ({ shifts } = (await response.json()) as { shifts: { startsAt: string; endsAt: string }[] });
    });

    it('has Kit Morgan working next Wednesday 17:00 to 22:30 as a Kitchen Porter, so the Bar Add a Shift dialog blocks those hours', () => {
      expect(shifts.map(({ startsAt, endsAt }) => [startsAt, endsAt])).toEqual([
        ['2026-01-14T17:00:00.000Z', '2026-01-14T22:30:00.000Z'],
      ]);
    });
  });
});
