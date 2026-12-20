import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import type { UsageSummary } from '@rota-ready/shared';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { createSeeder } from '#src/dev-seed/seeder/dev-seeder.js';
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

describe('seeding the busy Venue for the dev User: the Operator records seeded again, and who may see them', () => {
  let app: TestApp;

  async function asTheOperator(path: string) {
    return (await app.request('GET', path, { as: DEV_USER })).json();
  }

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY, { operatorEmails: [DEV_USER.email] });
    app.setClock(NOW);
  });

  afterEach(() => app.close());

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
