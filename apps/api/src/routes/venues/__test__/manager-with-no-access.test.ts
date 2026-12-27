import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createManagerFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToFree,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };

describe('a Manager of a Venue who has been given nothing yet', () => {
  let app: TestApp;
  let venue: { id: string };
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OWNER.email] });
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
  });

  afterEach(() => app.close());

  describe('when they list their Venues', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/venues', { as: MANAGER });
    });

    it('sees the Venue they manage, marked as a Manager', async () => {
      expect(await response.json()).toEqual([
        {
          id: venue.id,
          name: 'The Crown',
          timeZone: 'Europe/London',
          plan: 'pro',
          canDraftRota: false,
          memberRole: 'manager',
          staffApp: { name: 'The Crown', letters: 'C' },
        },
      ]);
    });
  });

  describe('when the Venue is on Free', () => {
    beforeEach(async () => {
      await moveVenueToFree(app.db, venue.id);
      response = await app.request('GET', '/api/venues', { as: MANAGER });
    });

    it('still lists the Venue, with its Plan so the app can say why they cannot open it', async () => {
      expect(await response.json()).toMatchObject([{ plan: 'free', memberRole: 'manager' }]);
    });
  });

  describe('when they try to create a Venue of their own', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/venues', {
        as: MANAGER,
        body: { name: 'My Own Place', timeZone: 'Europe/London' },
      });
    });

    it('is refused with venue_already_exists', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'venue_already_exists' }]);
    });

    it('leaves the Venue count alone', async () => {
      expect(await app.db.venue.count()).toBe(1);
    });
  });

  describe('when they record a page view of their Venue', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: MANAGER,
        body: { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: venue.id },
      });
    });

    it('is refused with a 404, so the Owner usage counts are not theirs', () => {
      expect(response.status).toBe(404);
    });

    it('stores nothing', async () => {
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when they record a page view that belongs to no Venue', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/usage', {
        as: MANAGER,
        body: { kind: 'page_view', screen: '/ask-the-owner', venueId: null },
      });
    });

    it('is accepted', () => {
      expect(response.status).toBe(204);
    });
  });

  describe('when they report a browser error from their Venue', () => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/browser-errors', {
        as: MANAGER,
        body: {
          kind: 'uncaught',
          message: 'Cannot read properties of undefined',
          stack: 'TypeError: Cannot read properties of undefined\n    at index-abc.js:1:2',
          screen: '/venues/:venueId',
          appVersion: 'a1b2c3d',
          browser: 'Chrome 131',
          venueId: venue.id,
        },
      });
    });

    it('is accepted, so the Operator sees it against the Venue', () => {
      expect(response.status).toBe(204);
    });
  });

  describe('when they ask for the Operator page', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues', { as: MANAGER });
    });

    it('is refused with a 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Owner adds a Department after the Manager has Can edit on the first', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: (await firstDepartmentOf(app.db, venue.id)).id,
        level: 'edit',
      });
      response = await app.request('POST', `/api/venues/${venue.id}/departments`, {
        as: OWNER,
        body: { name: 'Bar' },
      });
    });

    it('gives the Manager no access to the new Department', async () => {
      const { id } = (await response.json()) as { id: string };
      expect(await app.db.departmentAccess.count({ where: { departmentId: id } })).toBe(0);
    });
  });

  describe('when the Venue moves from Pro to Free and back with Can edit on its first Department', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: (await firstDepartmentOf(app.db, venue.id)).id,
        level: 'edit',
      });
      await moveVenueToFree(app.db, venue.id);
      await moveVenueToPro(app.db, venue.id);
    });

    it('keeps the Can edit', async () => {
      expect(await app.db.departmentAccess.findMany({ select: { level: true } })).toEqual([{ level: 'edit' }]);
    });
  });
});
