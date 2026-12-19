import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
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
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  function rolesPath(venueId: string) {
    return `/api/venues/${venueId}/roles`;
  }

  async function roleNamesIn(venueId: string) {
    const roles = await app.db.role.findMany({ where: { venueId }, orderBy: { name: 'asc' } });
    return roles.map(({ name }) => name);
  }

  describe('GET /roles', () => {
    beforeEach(async () => {
      await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
    });

    describe('when no token is sent', () => {
      beforeEach(async () => {
        response = await app.request('GET', rolesPath(ownVenue.id));
      });

      it('responds with 401', () => {
        expect(response.status).toBe(401);
      });
    });

    describe('when a member of another venue requests it', () => {
      beforeEach(async () => {
        response = await app.request('GET', rolesPath(otherVenue.id), { as: OWNER });
      });

      it('responds with 404 and the not_found code', async () => {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ code: 'not_found' });
      });

      it("leaves the other venue's Roles unchanged", async () => {
        expect(await roleNamesIn(otherVenue.id)).toEqual(['Bar']);
      });
    });
  });

  describe('GET /api/venues/:venueId/roles', () => {
    describe('when the venue has Roles in two Departments and another venue has its own', () => {
      let kitchen: { id: string };
      let drinks: { id: string };

      beforeEach(async () => {
        kitchen = await firstDepartmentOf(app.db, ownVenue.id);
        drinks = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Drinks' });
        await createRole(app.db, { venueId: ownVenue.id, name: 'kitchen porter', departmentId: kitchen.id });
        await createRole(app.db, { venueId: ownVenue.id, name: 'Bar', departmentId: drinks.id });
        await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
        response = await app.request('GET', rolesPath(ownVenue.id), { as: OWNER });
      });

      it("returns only the venue's Roles with their Departments, sorted by name ignoring case", async () => {
        expect(await response.json()).toEqual([
          { id: expect.any(String), name: 'Bar', departmentId: drinks.id },
          { id: expect.any(String), name: 'kitchen porter', departmentId: kitchen.id },
        ]);
      });
    });
  });
});
