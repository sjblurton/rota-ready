import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };

describe('GET /api/operator/errors', () => {
  let app: TestApp;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    await app.db.errorGroup.createMany({
      data: [
        {
          source: 'browser',
          message: 'Older error',
          screen: '/venues/:venueId/staff',
          count: 3,
          firstSeenAt: new Date('2026-12-01T09:00:00Z'),
          lastSeenAt: new Date('2026-12-03T09:00:00Z'),
        },
        {
          source: 'browser',
          message: 'Newer error',
          screen: '/venues/:venueId/rota/:weekStart',
          firstSeenAt: new Date('2026-12-05T09:00:00Z'),
          lastSeenAt: new Date('2026-12-05T10:00:00Z'),
        },
      ],
    });
  });

  afterEach(() => app.close());

  describe('when the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/errors', { as: OPERATOR });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('lists the groups with the most recently seen first', async () => {
      const groups = (await response.json()) as { message: string }[];
      expect(groups.map(({ message }) => message)).toEqual(['Newer error', 'Older error']);
    });

    it('gives each group its source, screen, count and times', async () => {
      const groups = await response.json();
      expect(groups).toMatchObject([
        {
          source: 'browser',
          screen: '/venues/:venueId/rota/:weekStart',
          count: 1,
          firstSeenAt: '2026-12-05T09:00:00.000Z',
          lastSeenAt: '2026-12-05T10:00:00.000Z',
        },
        {
          source: 'browser',
          screen: '/venues/:venueId/staff',
          count: 3,
          firstSeenAt: '2026-12-01T09:00:00.000Z',
          lastSeenAt: '2026-12-03T09:00:00.000Z',
        },
      ]);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/errors', { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/errors');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
