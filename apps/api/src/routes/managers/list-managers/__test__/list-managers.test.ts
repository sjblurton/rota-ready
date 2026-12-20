import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDepartment,
  createManagerFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToFree,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'sam@example.com' };
const NO_ACCESS_MANAGER = { id: '8a2b4c6d-0e1f-4a3b-9c5d-7e9f1a3b5c7d', email: 'jo@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const OTHER_MANAGER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'other-manager@example.com' };

describe('GET /api/venues/:venueId/managers', () => {
  let app: TestApp;
  let venue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, MANAGER, NO_ACCESS_MANAGER, OTHER_OWNER, OTHER_MANAGER]) {
      await createUser(app.db, user);
    }
    venue = await createVenueFor(app.db, OWNER.id, { firstDepartment: 'Kitchen' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: NO_ACCESS_MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: OTHER_MANAGER.id, venueId: otherVenue.id });
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'edit' });
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: bar.id, level: 'view' });
    await giveDepartmentAccess(app.db, {
      userId: OTHER_MANAGER.id,
      departmentId: (await firstDepartmentOf(app.db, otherVenue.id)).id,
      level: 'edit',
    });
  });

  afterEach(() => app.close());

  type ListForArguments = { id: string; email: string };

  function listFor(as: ListForArguments, target = venue) {
    return app.request('GET', `/api/venues/${target.id}/managers`, { as });
  }

  describe('when the Owner asks', () => {
    beforeEach(async () => {
      response = await listFor(OWNER);
    });

    it("lists each Manager of the Venue, oldest first, with their email and access, and no Owner or other Venue's Manager", async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [
          {
            id: MANAGER.id,
            email: MANAGER.email,
            access: [
              { departmentId: kitchen.id, level: 'edit' },
              { departmentId: bar.id, level: 'view' },
            ],
          },
          { id: NO_ACCESS_MANAGER.id, email: NO_ACCESS_MANAGER.email, access: [] },
        ],
      ]);
    });
  });

  describe('when a Department with access has been archived', () => {
    beforeEach(async () => {
      await app.db.department.update({
        where: { id: bar.id },
        data: { archivedAt: new Date('2026-01-05T12:00:00.000Z') },
      });
      response = await listFor(OWNER);
    });

    it('leaves that Department out', async () => {
      expect(((await response.json()) as { access: unknown[] }[])[0]?.access).toEqual([
        { departmentId: kitchen.id, level: 'edit' },
      ]);
    });
  });

  describe('when the Venue is on Free', () => {
    beforeEach(async () => {
      await moveVenueToFree(app.db, venue.id);
      response = await listFor(OWNER);
    });

    it('still lists the access that is kept', async () => {
      expect(((await response.json()) as { access: unknown[] }[])[0]?.access).toHaveLength(2);
    });
  });

  describe.each([
    ['a Manager of the Venue', MANAGER],
    ['the Owner of another Venue', OTHER_OWNER],
    ['a Manager of another Venue', OTHER_MANAGER],
  ])('when %s asks', (_who, as) => {
    beforeEach(async () => {
      response = await listFor(as);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/venues/${venue.id}/managers`);
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });
});
