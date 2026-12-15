import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ErrorGroupDetail, UsageSummary } from '@rota-ready/shared';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { createSeeder } from './seeder.js';
import { randomBytes } from 'node:crypto';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface ErrorGroupRow {
  id: string;
  source: string;
  message: string;
  count: number;
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: what the Operator sees', () => {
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
    let errors: ErrorGroupRow[];

    beforeEach(async () => {
      usage = (await asTheOperator('/api/operator/usage')) as UsageSummary;
      errors = (await asTheOperator('/api/operator/errors')) as ErrorGroupRow[];
    });

    it('counts each named event in both windows', () => {
      expect(usage.events.every(({ last7Days, last30Days }) => last7Days > 0 && last30Days > last7Days)).toBe(true);
    });

    it('lists the busiest screen first, by route pattern', () => {
      expect(usage.screens[0]?.screen).toBe('/venues/:venueId/rota/:weekStart');
    });

    it('lists one error group from each source, the most recently seen first', () => {
      expect(errors.map(({ source }) => source)).toEqual(['browser', 'staff_link', 'browser', 'api']);
    });

    it('counts each group by its occurrences', () => {
      expect(errors.map(({ count }) => count)).toEqual([5, 1, 3, 2]);
    });

    it('lists The Red Lion with its Plan and events', async () => {
      expect(await asTheOperator('/api/operator/venues')).toMatchObject([{ name: 'The Red Lion', plan: 'preview' }]);
    });

    describe('when the Operator opens the browser error with a mapped stack', () => {
      let detail: ErrorGroupDetail;

      beforeEach(async () => {
        const [first] = errors;
        if (!first) throw new Error('The seed has no error groups');
        detail = (await asTheOperator(`/api/operator/errors/${first.id}`)) as ErrorGroupDetail;
      });

      it('shows the readable stack', () => {
        expect(detail).toMatchObject({ stackMapped: true, stack: expect.stringContaining('shift-cell.tsx') });
      });

      it('lists every occurrence', () => {
        expect(detail.occurrences).toHaveLength(5);
      });
    });
  });

  describe("when the Operator's records are seeded a second time", () => {
    let usage: UsageSummary;
    let errors: ErrorGroupRow[];

    beforeEach(async () => {
      const venue = await app.db.venue.findFirstOrThrow({ where: { name: 'The Red Lion' } });
      const seeder = createSeeder({ db: app.db, staffLinkKey: randomBytes(32) });
      await seeder.addOperatorRecords(venue, DEV_USER, new Date(NOW));
      usage = (await asTheOperator('/api/operator/usage')) as UsageSummary;
      errors = (await asTheOperator('/api/operator/errors')) as ErrorGroupRow[];
    });

    it('still has one set of error groups', () => {
      expect(errors).toHaveLength(4);
    });

    it('still counts each page view once', () => {
      expect(usage.screens[0]?.last30Days).toBe(56);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    it('responds with 404', async () => {
      const other = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
      expect((await app.request('GET', '/api/operator/errors', { as: other })).status).toBe(404);
    });
  });
});
