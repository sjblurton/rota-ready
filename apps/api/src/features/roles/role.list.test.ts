import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRole, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe('/api/venues/:venueId/roles', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  function rolesPath(venue: { id: string }) {
    return `/api/venues/${venue.id}/roles`;
  }

  async function roleNamesIn(venue: { id: string }) {
    const roles = await app.db.role.findMany({ where: { venueId: venue.id }, orderBy: { name: 'asc' } });
    return roles.map(({ name }) => name);
  }

  describe('GET /roles', () => {
    beforeEach(async () => {
      await createRole(app.db, otherVenue, 'Bar');
    });

    describe('when no token is sent', () => {
      beforeEach(async () => {
        response = await app.request('GET', rolesPath(ownVenue));
      });

      it('responds with 401', () => {
        expect(response.status).toBe(401);
      });
    });

    describe('when a member of another venue requests it', () => {
      beforeEach(async () => {
        response = await app.request('GET', rolesPath(otherVenue), { as: OWNER });
      });

      it('responds with 404 and the not_found code', async () => {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ code: 'not_found' });
      });

      it("leaves the other venue's Roles unchanged", async () => {
        expect(await roleNamesIn(otherVenue)).toEqual(['Bar']);
      });
    });
  });

  describe('GET /api/venues/:venueId/roles', () => {
    describe('when the venue has Roles and another venue has its own', () => {
      beforeEach(async () => {
        await createRole(app.db, ownVenue, 'kitchen porter');
        await createRole(app.db, ownVenue, 'Bar');
        await createRole(app.db, otherVenue, 'Floor');
        response = await app.request('GET', rolesPath(ownVenue), { as: OWNER });
      });

      it("returns only the venue's Roles, sorted by name ignoring case", async () => {
        expect(await response.json()).toEqual([
          { id: expect.any(String), name: 'Bar' },
          { id: expect.any(String), name: 'kitchen porter' },
        ]);
      });
    });

    describe('when Staff Members are saved with only a text Role, as the API before the Venue had a list does', () => {
      beforeEach(async () => {
        await createActiveStaffMember(app.db, ownVenue, { name: 'Alex', role: 'Bar', email: 'alex@example.com', phone: null });
        await createActiveStaffMember(app.db, ownVenue, { name: 'Jo', role: ' bar ', email: 'jo@example.com', phone: null });
        await createActiveStaffMember(app.db, ownVenue, { name: 'Sam', role: 'Bar', email: 'sam@example.com', phone: null });
        await createActiveStaffMember(app.db, ownVenue, { name: 'Kim', role: 'Bar staff', email: 'kim@example.com', phone: null });
        response = await app.request('GET', rolesPath(ownVenue), { as: OWNER });
      });

      it('turns the text into Roles, merging case and surrounding spaces and keeping look-alikes apart', async () => {
        expect(await response.json()).toEqual([
          { id: expect.any(String), name: 'Bar' },
          { id: expect.any(String), name: 'Bar staff' },
        ]);
      });
    });
  });

});
