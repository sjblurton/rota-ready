import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
  createRotaFor,
  createUser,
  createVenueFor,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'sam@example.com' };
const WEEK = '2026-01-12';

describe('GET /api/venues/:venueId/published-week', () => {
  let app: TestApp;
  let venue: { id: string };
  let otherVenue: { id: string };
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, OTHER_OWNER, MANAGER]) {
      await createUser(app.db, user);
    }
    venue = await createVenueFor(app.db, OWNER.id);
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
    await createPublishedRotaFor(app.db, { venueId: otherVenue.id, weekStart: WEEK });
  });

  afterEach(() => app.close());

  function askAs(as: { id: string; email: string }, target = venue) {
    return app.request('GET', `/api/venues/${target.id}/published-week`, { as });
  }

  describe('when the Venue has only a Draft Week, and another Venue has a Published one', () => {
    beforeEach(async () => {
      await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK });
      response = await askAs(OWNER);
    });

    it('says no Week has been Published', async () => {
      expect(await response.json()).toEqual({ hasPublishedWeek: false });
    });
  });

  describe('when a second Department has Published a Week', () => {
    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK, departmentId: bar.id });
      response = await askAs(OWNER);
    });

    it('says a Week has been Published', async () => {
      expect(await response.json()).toEqual({ hasPublishedWeek: true });
    });
  });

  describe("when the Owner asks about another Venue's Weeks", () => {
    beforeEach(async () => {
      response = await askAs(OWNER, otherVenue);
    });

    it('answers 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when a Manager of the Venue asks', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, venue.id);
      await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
      response = await askAs(MANAGER);
    });

    it('answers 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
