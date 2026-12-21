import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = new Date('2026-12-01T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function report(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'uncaught',
    message: 'Cannot read properties of undefined',
    stack: 'TypeError: Cannot read properties of undefined\n    at index-abc.js:1:2',
    screen: '/venues/:venueId/rota/:weekStart',
    appVersion: 'a1b2c3d',
    browser: 'Chrome 131',
    venueId: null,
    ...overrides,
  };
}

describe('POST /api/browser-errors', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW.toISOString());
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', { body: report() });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });

    it('records nothing', async () => {
      expect(await app.db.errorGroup.count()).toBe(0);
    });
  });

  describe('when a signed-in User reports an error from a Venue page', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: report({ venueId: ownVenue.id }),
      });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('starts a group with a count of one, seen at the clock time', async () => {
      const groups = await app.db.errorGroup.findMany();
      expect(groups).toMatchObject([
        {
          source: 'browser',
          message: 'Cannot read properties of undefined',
          screen: '/venues/:venueId/rota/:weekStart',
          count: 1,
          firstSeenAt: NOW,
          lastSeenAt: NOW,
        },
      ]);
    });

    it('stores the stack, version, browser, Venue and User on the occurrence', async () => {
      const occurrences = await app.db.errorOccurrence.findMany();
      expect(occurrences).toMatchObject([
        {
          kind: 'uncaught',
          stack: 'TypeError: Cannot read properties of undefined\n    at index-abc.js:1:2',
          appVersion: 'a1b2c3d',
          browser: 'Chrome 131',
          venueId: ownVenue.id,
          userId: OWNER.id,
        },
      ]);
    });

    describe('when the same error comes again later', () => {
      beforeEach(async () => {
        app.setClock('2026-12-02T09:00:00Z');
        response = await app.request('POST', '/api/browser-errors', {
          as: OWNER,
          body: report({ kind: 'rejection', venueId: ownVenue.id }),
        });
      });

      it('keeps one group and bumps its count and last seen', async () => {
        const groups = await app.db.errorGroup.findMany();
        expect(groups).toMatchObject([{ count: 2, lastSeenAt: new Date('2026-12-02T09:00:00Z') }]);
      });

      it('keeps the first seen time', async () => {
        const [group] = await app.db.errorGroup.findMany();
        expect(group?.firstSeenAt.getTime()).toBeLessThan(group?.lastSeenAt.getTime() ?? 0);
      });

      it('keeps both occurrences', async () => {
        expect(await app.db.errorOccurrence.count()).toBe(2);
      });
    });

    describe('when the same message comes from another screen', () => {
      beforeEach(async () => {
        response = await app.request('POST', '/api/browser-errors', {
          as: OWNER,
          body: report({ screen: '/venues/:venueId/staff' }),
        });
      });

      it('starts another group', async () => {
        expect(await app.db.errorGroup.count()).toBe(2);
      });
    });
  });

  describe('when the report names a Venue the User is not a member of', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: report({ venueId: otherVenue.id }),
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });

    it('records nothing', async () => {
      expect(await app.db.errorGroup.count()).toBe(0);
    });
  });

  describe('when the message and stack hold an email address', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: report({
          message: `Could not find ${OWNER.email}`,
          stack: `Error: Could not find ${OWNER.email}\n    at index-abc.js:1:2`,
        }),
      });
    });

    it('stores no email address anywhere in the error tables', async () => {
      const stored = JSON.stringify([await app.db.errorGroup.findMany(), await app.db.errorOccurrence.findMany()]);
      expect(stored).not.toContain('@');
    });

    it('keeps the rest of the message', async () => {
      const [group] = await app.db.errorGroup.findMany();
      expect(group?.message).toBe('Could not find [email]');
    });
  });

  describe('when the message and stack are longer than the caps', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: report({ message: 'm'.repeat(1000), stack: 's'.repeat(20_000) }),
      });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('stores them cut to the caps', async () => {
      const [group] = await app.db.errorGroup.findMany();
      const [occurrence] = await app.db.errorOccurrence.findMany();
      expect([group?.message.length, occurrence?.stack.length]).toEqual([300, 8000]);
    });
  });

  describe('when the report has a field the contract does not list', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: report({ requestBody: '{"name":"Alice"}' }),
      });
    });

    it('stores the report without the extra field', async () => {
      expect(JSON.stringify(await app.db.errorOccurrence.findMany())).not.toContain('Alice');
    });
  });

  describe('when the kind is not one we record', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', { as: OWNER, body: report({ kind: 'validation' }) });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when rows are older than 90 days', () => {
    let oldGroupId: string;
    let quietGroupId: string;
    let busyGroupId: string;

    beforeEach(async () => {
      const now = NOW.getTime();
      const longAgo = new Date(now - 91 * DAY_MS);
      const recent = new Date(now - 89 * DAY_MS);
      const quiet = await app.db.errorGroup.create({
        data: { source: 'browser', message: 'Quiet', screen: '/a', firstSeenAt: longAgo, lastSeenAt: longAgo },
      });
      await app.db.errorOccurrence.create({
        data: {
          groupId: quiet.id,
          kind: 'crash',
          stack: '',
          appVersion: 'v1',
          browser: 'Chrome 1',
          occurredAt: longAgo,
        },
      });
      const busy = await app.db.errorGroup.create({
        data: { source: 'browser', message: 'Busy', screen: '/b', firstSeenAt: longAgo, lastSeenAt: recent },
      });
      await app.db.errorOccurrence.createMany({
        data: [longAgo, recent].map((occurredAt) => ({
          groupId: busy.id,
          kind: 'crash' as const,
          stack: '',
          appVersion: 'v1',
          browser: 'Chrome 1',
          occurredAt,
        })),
      });
      quietGroupId = quiet.id;
      busyGroupId = busy.id;
      oldGroupId = quiet.id;
      response = await app.request('POST', '/api/browser-errors', { as: OWNER, body: report() });
    });

    it('deletes the group that has been quiet for 90 days, with its occurrences', async () => {
      expect(await app.db.errorGroup.findUnique({ where: { id: quietGroupId } })).toBeNull();
      expect(await app.db.errorOccurrence.count({ where: { groupId: oldGroupId } })).toBe(0);
    });

    it('keeps a group seen within 90 days but deletes its old occurrences', async () => {
      const dates = await app.db.errorOccurrence.findMany({ where: { groupId: busyGroupId } });
      expect(dates.map(({ occurredAt }) => occurredAt)).toEqual([new Date(NOW.getTime() - 89 * DAY_MS)]);
    });

    it('keeps the new occurrence', async () => {
      expect(await app.db.errorGroup.count({ where: { message: 'Cannot read properties of undefined' } })).toBe(1);
    });
  });

  describe('when a muted group has been quiet for 90 days and the same error comes again', () => {
    let mutedGroupId: string;

    beforeEach(async () => {
      const longAgo = new Date(NOW.getTime() - 120 * DAY_MS);
      const muted = await app.db.errorGroup.create({
        data: {
          source: 'browser',
          message: 'Cannot read properties of undefined',
          screen: '/venues/:venueId/rota/:weekStart',
          count: 7,
          firstSeenAt: longAgo,
          lastSeenAt: longAgo,
          mutedAt: longAgo,
        },
      });
      await app.db.errorOccurrence.create({
        data: {
          groupId: muted.id,
          kind: 'crash',
          stack: '',
          appVersion: 'v1',
          browser: 'Chrome 1',
          occurredAt: longAgo,
        },
      });
      mutedGroupId = muted.id;
      response = await app.request('POST', '/api/browser-errors', { as: OWNER, body: report() });
    });

    it('keeps counting the muted group and leaves it muted', async () => {
      const stored = await app.db.errorGroup.findUnique({ where: { id: mutedGroupId } });
      expect([stored?.count, stored?.lastSeenAt, stored?.mutedAt === null]).toEqual([8, NOW, false]);
    });

    it('deletes its old occurrences', async () => {
      expect(await app.db.errorOccurrence.count({ where: { groupId: mutedGroupId, occurredAt: { lt: NOW } } })).toBe(0);
    });
  });

  describe('when a muted group has been quiet for 90 days and nothing new arrives for it', () => {
    let mutedGroupId: string;

    beforeEach(async () => {
      const longAgo = new Date(NOW.getTime() - 120 * DAY_MS);
      const muted = await app.db.errorGroup.create({
        data: {
          source: 'browser',
          message: 'A muted noise',
          screen: '/a',
          firstSeenAt: longAgo,
          lastSeenAt: longAgo,
          mutedAt: longAgo,
        },
      });
      mutedGroupId = muted.id;
      response = await app.request('POST', '/api/browser-errors', { as: OWNER, body: report() });
    });

    it('keeps the muted group', async () => {
      expect(await app.db.errorGroup.findUnique({ where: { id: mutedGroupId } })).not.toBeNull();
    });
  });

  describe('when more than a batch of occurrences is old', () => {
    beforeEach(async () => {
      const longAgo = new Date(NOW.getTime() - 91 * DAY_MS);
      const busy = await app.db.errorGroup.create({
        data: {
          source: 'browser',
          message: 'Busy',
          screen: '/b',
          firstSeenAt: longAgo,
          lastSeenAt: NOW,
        },
      });
      await app.db.errorOccurrence.createMany({
        data: Array.from({ length: 60 }, () => ({
          groupId: busy.id,
          kind: 'crash' as const,
          stack: '',
          appVersion: 'v1',
          browser: 'Chrome 1',
          occurredAt: longAgo,
        })),
      });
      response = await app.request('POST', '/api/browser-errors', { as: OWNER, body: report() });
    });

    it('deletes only a small batch on each save', async () => {
      const cutoff = new Date(NOW.getTime() - 90 * DAY_MS);
      expect(await app.db.errorOccurrence.count({ where: { occurredAt: { lt: cutoff } } })).toBe(10);
    });
  });
});
