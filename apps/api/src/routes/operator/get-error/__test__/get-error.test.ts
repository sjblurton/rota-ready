import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const MISSING_GROUP_ID = '0c1f6a52-3b7e-4d88-9f0a-1e2d3c4b5a69';

describe('GET /api/operator/errors/:groupId', () => {
  let app: TestApp;
  let response: Response;
  let groupId: string;
  let venueId: string;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' })).id;
    const group = await app.db.errorGroup.create({
      data: {
        source: 'browser',
        message: 'Cannot read properties of undefined',
        screen: '/venues/:venueId/rota/:weekStart',
        count: 25,
        firstSeenAt: new Date('2026-12-01T00:00:00Z'),
        lastSeenAt: new Date('2026-12-25T00:00:00Z'),
      },
    });
    groupId = group.id;
    await app.db.errorOccurrence.createMany({
      data: Array.from({ length: 25 }, (_, day) => ({
        groupId,
        kind: 'uncaught' as const,
        stack: `stack ${day + 1}`,
        appVersion: 'a1b2c3d',
        browser: 'Chrome 131',
        venueId,
        userId: OWNER.id,
        occurredAt: new Date(Date.UTC(2026, 11, day + 1)),
      })),
    });
  });

  afterEach(() => app.close());

  describe('when the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/errors/${groupId}`, { as: OPERATOR });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('returns the group with the stack of its latest occurrence', async () => {
      expect(await response.json()).toMatchObject({
        id: groupId,
        message: 'Cannot read properties of undefined',
        count: 25,
        stack: 'stack 25',
        stackMapped: false,
      });
    });

    it('returns the last 20 occurrences, newest first', async () => {
      const { occurrences } = (await response.json()) as { occurrences: { occurredAt: string }[] };
      expect([occurrences.length, occurrences[0]?.occurredAt, occurrences[19]?.occurredAt]).toEqual([
        20,
        '2026-12-25T00:00:00.000Z',
        '2026-12-06T00:00:00.000Z',
      ]);
    });

    it('gives each occurrence its kind, version, browser, Venue and User', async () => {
      const { occurrences } = (await response.json()) as { occurrences: unknown[] };
      expect(occurrences[0]).toMatchObject({
        kind: 'uncaught',
        appVersion: 'a1b2c3d',
        browser: 'Chrome 131',
        venueId,
        userId: OWNER.id,
      });
    });

    it('holds no email address or name', async () => {
      expect(JSON.stringify(await response.json())).not.toMatch(/@|The Crown/);
    });
  });

  describe('when the Operator asks for a group that does not exist', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/errors/${MISSING_GROUP_ID}`, { as: OPERATOR });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/errors/${groupId}`, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/errors/${groupId}`);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
