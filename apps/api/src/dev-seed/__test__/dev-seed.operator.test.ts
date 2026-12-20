import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { UsageSummary } from '@rota-ready/shared';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

allowSlowHooks();

describe('seeding the busy Venue for the dev User: what the Operator sees in usage', () => {
  let app: TestApp;

  async function asTheOperator(path: string) {
    return (await app.request('GET', path, { as: DEV_USER })).json();
  }

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY, { operatorEmails: [DEV_USER.email] });
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when the dev User is the Operator', () => {
    let usage: UsageSummary;

    beforeEach(async () => {
      usage = (await asTheOperator('/api/operator/usage')) as UsageSummary;
    });

    it('counts each named event in both windows', () => {
      expect(usage.events.every(({ last7Days, last30Days }) => last7Days > 0 && last30Days > last7Days)).toBe(true);
    });

    it('lists the busiest screen first, by route pattern', () => {
      expect(usage.screens[0]?.screen).toBe('/venues/:venueId/rota/:weekStart');
    });

    it('lists The Red Lion with its Plan and events', async () => {
      expect(await asTheOperator('/api/operator/venues')).toMatchObject([{ name: 'The Red Lion', plan: 'preview' }]);
    });
  });
});
