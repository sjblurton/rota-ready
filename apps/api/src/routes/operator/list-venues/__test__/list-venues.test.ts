import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const OWNER_2 = { id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', email: 'owner2@example.com' };
const OWNER_3 = { id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a', email: 'owner3@example.com' };
const NOW = new Date('2026-12-31T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  return new Date(NOW.getTime() - days * DAY_MS);
}

describe('GET /api/operator/venues', () => {
  let app: TestApp;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    app.setClock(NOW.toISOString());
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    await createUser(app.db, OWNER_2);
    await createUser(app.db, OWNER_3);
    const crown = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    const anchor = await createVenueFor(app.db, OWNER_2.id, { name: 'The Anchor' });
    await createVenueFor(app.db, OWNER_3.id, { name: 'The Rose' });
    await app.db.venue.update({ where: { id: anchor.id }, data: { plan: 'pro' } });
    await app.db.usageRecord.createMany({
      data: [
        { kind: 'page_view', screen: '/a', venueId: crown.id, occurredAt: daysAgo(1) },
        { kind: 'event', name: 'rota_published', venueId: crown.id, occurredAt: daysAgo(2) },
        { kind: 'event', name: 'rota_published', venueId: crown.id, occurredAt: daysAgo(50) },
        { kind: 'page_view', screen: '/a', venueId: crown.id, occurredAt: daysAgo(45) },
        { kind: 'page_view', screen: '/a', venueId: anchor.id, occurredAt: daysAgo(40) },
      ],
    });
  });

  afterEach(() => app.close());

  describe('when the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues', { as: OPERATOR });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('lists each Venue with its Plan, last active time and named events in 30 days, leaving out page views, the most recently active first', async () => {
      const venues = (await response.json()) as Record<string, unknown>[];
      expect(venues.map(({ id: _id, ...rest }) => rest)).toEqual([
        { name: 'The Crown', plan: 'free', lastActiveAt: daysAgo(1).toISOString(), eventsLast30Days: 1 },
        { name: 'The Anchor', plan: 'pro', lastActiveAt: daysAgo(40).toISOString(), eventsLast30Days: 0 },
        { name: 'The Rose', plan: 'free', lastActiveAt: null, eventsLast30Days: 0 },
      ]);
    });
  });

  describe('when the Operator asks while there is a demo template', () => {
    beforeEach(async () => {
      const templateOwner = await createUser(app.db);
      const template = await createVenueFor(app.db, templateOwner.id, { name: 'The Red Lion' });
      await app.db.demoTemplate.create({
        data: { weekStart: new Date('2026-12-28T00:00:00Z'), ownerUserId: templateOwner.id, venueId: template.id },
      });
      response = await app.request('GET', '/api/operator/venues', { as: OPERATOR });
    });

    it('leaves it out', async () => {
      const venues = (await response.json()) as { name: string }[];
      expect(venues.map(({ name }) => name)).not.toContain('The Red Lion');
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues', { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
