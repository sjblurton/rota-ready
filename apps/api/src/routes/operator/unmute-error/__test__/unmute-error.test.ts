import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const MISSING_GROUP_ID = '0c1f6a52-3b7e-4d88-9f0a-1e2d3c4b5a69';
const MUTED_AT = new Date('2026-12-08T00:00:00Z');

describe('POST /api/operator/errors/:groupId/unmute', () => {
  let app: TestApp;
  let response: Response;
  let groupId: string;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const group = await app.db.errorGroup.create({
      data: {
        source: 'browser',
        message: 'Cannot read properties of undefined',
        screen: '/venues/:venueId/rota/:weekStart',
        count: 4,
        firstSeenAt: new Date('2026-12-01T00:00:00Z'),
        lastSeenAt: new Date('2026-12-05T00:00:00Z'),
        mutedAt: MUTED_AT,
      },
    });
    groupId = group.id;
  });

  afterEach(() => app.close());

  describe('when the Operator unmutes a muted group', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/unmute`, { as: OPERATOR });
    });

    it('responds with 200 and the group with no mute', async () => {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: groupId, count: 4, mutedAt: null });
    });

    it('clears the stored mute', async () => {
      const stored = await app.db.errorGroup.findUnique({ where: { id: groupId } });
      expect(stored?.mutedAt).toBeNull();
    });
  });

  describe('when the group is not muted', () => {
    beforeEach(async () => {
      await app.db.errorGroup.update({ where: { id: groupId }, data: { mutedAt: null } });
      response = await app.request('POST', `/api/operator/errors/${groupId}/unmute`, { as: OPERATOR });
    });

    it('responds with 200 and the group still unmuted', async () => {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ mutedAt: null });
    });
  });

  describe('when the group does not exist', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${MISSING_GROUP_ID}/unmute`, { as: OPERATOR });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/unmute`, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });

    it('leaves the group muted', async () => {
      const stored = await app.db.errorGroup.findUnique({ where: { id: groupId } });
      expect(stored?.mutedAt).toEqual(MUTED_AT);
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/unmute`);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
