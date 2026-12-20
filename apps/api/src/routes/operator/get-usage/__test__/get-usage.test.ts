import type { UsageSummary } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const OWNER_2 = { id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', email: 'owner2@example.com' };
const NOW = new Date('2026-12-31T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  return new Date(NOW.getTime() - days * DAY_MS);
}

describe('GET /api/operator/usage', () => {
  let app: TestApp;
  let response: Response;
  let crown: { id: string };
  let anchor: { id: string };

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    app.setClock(NOW.toISOString());
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    await createUser(app.db, OWNER_2);
    crown = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    anchor = await createVenueFor(app.db, OWNER_2.id, { name: 'The Anchor' });
    await app.db.usageRecord.createMany({
      data: [
        { kind: 'event', name: 'rota_published', venueId: crown.id, occurredAt: daysAgo(1) },
        { kind: 'event', name: 'rota_published', venueId: crown.id, occurredAt: daysAgo(20) },
        { kind: 'event', name: 'rota_published', venueId: anchor.id, occurredAt: daysAgo(3) },
        { kind: 'event', name: 'rota_published', venueId: anchor.id, occurredAt: daysAgo(40) },
        { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: crown.id, occurredAt: daysAgo(2) },
        { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: anchor.id, occurredAt: daysAgo(10) },
        { kind: 'page_view', screen: '/venues/:venueId/staff', venueId: anchor.id, occurredAt: daysAgo(5) },
      ],
    });
  });

  afterEach(() => app.close());

  describe('when the Operator asks across every Venue', () => {
    let usage: UsageSummary;

    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/usage', { as: OPERATOR });
      usage = (await response.json()) as UsageSummary;
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('counts the Venues', () => {
      expect(usage.venueCount).toBe(2);
    });

    it('counts each event over 7 and 30 days, leaving out older ones', () => {
      expect(usage.events.find(({ name }) => name === 'rota_published')).toEqual({
        name: 'rota_published',
        last7Days: 2,
        last30Days: 3,
      });
    });

    it('lists every event on the closed list, with zeros for those not seen', () => {
      expect(usage.events.find(({ name }) => name === 'draft_started')).toEqual({
        name: 'draft_started',
        last7Days: 0,
        last30Days: 0,
      });
    });

    it('counts each screen, the busiest first', () => {
      expect(usage.screens).toEqual([
        { screen: '/venues/:venueId/rota', last7Days: 1, last30Days: 2 },
        { screen: '/venues/:venueId/staff', last7Days: 1, last30Days: 1 },
      ]);
    });
  });

  describe('when the Operator asks about one Venue', () => {
    let usage: UsageSummary;

    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/venues/${crown.id}/usage`, { as: OPERATOR });
      usage = (await response.json()) as UsageSummary;
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('counts only that Venue', () => {
      expect(usage.events.find(({ name }) => name === 'rota_published')).toEqual({
        name: 'rota_published',
        last7Days: 1,
        last30Days: 2,
      });
      expect(usage.screens).toEqual([{ screen: '/venues/:venueId/rota', last7Days: 1, last30Days: 1 }]);
    });

    it('reports one Venue', () => {
      expect(usage.venueCount).toBe(1);
    });
  });

  describe('when the Operator asks about a Venue that does not exist', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues/6b2f1c9e-0d4a-4b7e-9c3a-1e5f8a7d2b40/usage', {
        as: OPERATOR,
      });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe.each(['/api/operator/usage', '/api/operator/venues/6b2f1c9e-0d4a-4b7e-9c3a-1e5f8a7d2b40/usage'])(
    'when an Owner who is not the Operator asks for %s',
    (path) => {
      beforeEach(async () => {
        response = await app.request('GET', path, { as: OWNER });
      });

      it('responds with 404 and the not_found code', async () => {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ code: 'not_found' });
      });
    },
  );

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/usage');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
