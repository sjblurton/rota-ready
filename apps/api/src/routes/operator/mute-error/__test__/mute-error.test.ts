import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const MISSING_GROUP_ID = '0c1f6a52-3b7e-4d88-9f0a-1e2d3c4b5a69';
const NOW = '2026-12-10T09:00:00.000Z';

describe('POST /api/operator/errors/:groupId/mute', () => {
  let app: TestApp;
  let response: Response;
  let groupId: string;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    app.setClock(NOW);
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
      },
    });
    groupId = group.id;
  });

  afterEach(() => app.close());

  describe('when the Operator mutes a group', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/mute`, { as: OPERATOR });
    });

    it('responds with 200 and the group marked muted at the time of the request', async () => {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: groupId, count: 4, mutedAt: NOW });
    });

    it('stores the mute', async () => {
      const stored = await app.db.errorGroup.findUnique({ where: { id: groupId } });
      expect(stored?.mutedAt).toEqual(new Date(NOW));
    });

    it('lists the group as muted', async () => {
      const list = await app.request('GET', '/api/operator/errors', { as: OPERATOR });
      expect(await list.json()).toMatchObject([{ id: groupId, mutedAt: NOW }]);
    });
  });

  describe('when the group is already muted', () => {
    beforeEach(async () => {
      await app.db.errorGroup.update({ where: { id: groupId }, data: { mutedAt: new Date('2026-12-08T00:00:00Z') } });
      response = await app.request('POST', `/api/operator/errors/${groupId}/mute`, { as: OPERATOR });
    });

    it('responds with 200 and keeps the first mute time', async () => {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ mutedAt: '2026-12-08T00:00:00.000Z' });
    });
  });

  describe('when the group does not exist', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${MISSING_GROUP_ID}/mute`, { as: OPERATOR });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/mute`, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });

    it('leaves the group unmuted', async () => {
      const stored = await app.db.errorGroup.findUnique({ where: { id: groupId } });
      expect(stored?.mutedAt).toBeNull();
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/operator/errors/${groupId}/mute`);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
