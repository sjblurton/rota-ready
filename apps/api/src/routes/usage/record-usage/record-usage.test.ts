import { usageEventNames } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = new Date('2026-12-01T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

describe('POST /api/usage', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW.toISOString());
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        body: { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: null },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });

    it('records nothing', async () => {
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when a signed-in User views a Venue page', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: ownVenue.id },
      });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('stores the screen, Venue, User, Plan and time, and nothing else', async () => {
      const records = await app.db.usageRecord.findMany({ omit: { id: true } });
      expect(records).toEqual([
        {
          kind: 'page_view',
          name: null,
          screen: '/venues/:venueId/rota',
          venueId: ownVenue.id,
          userId: OWNER.id,
          plan: 'free',
          occurredAt: NOW,
        },
      ]);
    });
  });

  describe('when a signed-in User views a page that has no Venue', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen: '/onboarding', venueId: null },
      });
    });

    it('stores the view with no Venue and no Plan', async () => {
      expect(await app.db.usageRecord.findMany()).toMatchObject([{ screen: '/onboarding', venueId: null, plan: null }]);
    });
  });

  describe.each(usageEventNames)('when the %s event is sent', (name) => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'event', name, venueId: ownVenue.id },
      });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('stores the name with the Venue, User and Plan', async () => {
      expect(await app.db.usageRecord.findMany()).toMatchObject([
        { kind: 'event', name, screen: null, venueId: ownVenue.id, userId: OWNER.id, plan: 'free' },
      ]);
    });
  });

  describe('when an event name is not on the list', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'event', name: 'rota_deleted', venueId: ownVenue.id },
      });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });

    it('records nothing', async () => {
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when an event carries typed text', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'event', name: 'ask_asked', venueId: ownVenue.id, question: 'Who is off on Friday? Alice?' },
      });
    });

    it('stores the event without the extra field', async () => {
      expect(JSON.stringify(await app.db.usageRecord.findMany())).not.toContain('Alice');
    });
  });

  describe.each(['', 'venues/rota', '/venues?week=1', '/venues with spaces'])('when the screen is %j', (screen) => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen, venueId: null },
      });
    });

    it('responds with 400 and records nothing', async () => {
      expect(response.status).toBe(400);
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when an event names no Venue', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'event', name: 'rota_published', venueId: null },
      });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the report names a Venue the User is not a member of', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'event', name: 'rota_published', venueId: otherVenue.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });

    it('records nothing', async () => {
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when the screen is longer than the cap', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen: `/${'s'.repeat(1000)}`, venueId: null },
      });
    });

    it('stores it cut to 200 characters', async () => {
      const [record] = await app.db.usageRecord.findMany();
      expect(record?.screen?.length).toBe(200);
    });
  });

  describe('when records are older than 90 days', () => {
    beforeEach(async () => {
      await app.db.usageRecord.createMany({
        data: [
          { kind: 'page_view', screen: '/old', occurredAt: new Date(NOW.getTime() - 91 * DAY_MS) },
          { kind: 'page_view', screen: '/recent', occurredAt: new Date(NOW.getTime() - 89 * DAY_MS) },
        ],
      });
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen: '/new', venueId: null },
      });
    });

    it('deletes the old one and keeps the rest', async () => {
      const screens = (await app.db.usageRecord.findMany({ orderBy: { screen: 'asc' } })).map(({ screen }) => screen);
      expect(screens).toEqual(['/new', '/recent']);
    });
  });

  describe('when more than a batch of records is old', () => {
    beforeEach(async () => {
      await app.db.usageRecord.createMany({
        data: Array.from({ length: 60 }, () => ({
          kind: 'page_view' as const,
          screen: '/old',
          occurredAt: new Date(NOW.getTime() - 91 * DAY_MS),
        })),
      });
      response = await app.request('POST', '/api/usage', {
        as: OWNER,
        body: { kind: 'page_view', screen: '/new', venueId: null },
      });
    });

    it('deletes only a small batch on each save', async () => {
      expect(await app.db.usageRecord.count({ where: { screen: '/old' } })).toBe(10);
    });
  });
});
