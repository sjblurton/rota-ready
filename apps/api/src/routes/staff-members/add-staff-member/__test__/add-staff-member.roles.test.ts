import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRole, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const ALEX = { name: 'Alex Smith', email: null, phone: null };

describe('POST /api/venues/:venueId/staff-members with several Roles', () => {
  let app: TestApp;
  let response: Response;
  let venueId: string;
  let bar: { id: string; name: string };
  let kitchen: { id: string; name: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' })).id;
    bar = await createRole(app.db, { venueId, name: 'Bar' });
    kitchen = await createRole(app.db, { venueId, name: 'Kitchen' });
  });

  afterEach(() => app.close());

  function add(roles: { roleIds?: string[]; roleId?: string }) {
    return app.request('POST', `/api/venues/${venueId}/staff-members`, { as: OWNER, body: { ...ALEX, ...roles } });
  }

  function storedStaffMembers() {
    return app.db.staffMember.findMany({ where: { venueId }, select: { name: true } });
  }

  describe('when the Owner adds a Staff Member with two Roles', () => {
    let added: { usualRole: unknown; roles: unknown[] };

    beforeEach(async () => {
      response = await add({ roleIds: [kitchen.id, bar.id] });
      added = (await response.json()) as typeof added;
    });

    it('responds with 201', () => {
      expect(response.status).toBe(201);
    });

    it('makes the first Role their usual Role', () => {
      expect(added.usualRole).toEqual({ id: kitchen.id, name: 'Kitchen' });
    });

    it('lets them work both Roles', () => {
      expect(added.roles).toHaveLength(2);
      expect(added.roles).toEqual(
        expect.arrayContaining([
          { id: kitchen.id, name: 'Kitchen' },
          { id: bar.id, name: 'Bar' },
        ]),
      );
    });
  });

  describe('when the same Role is sent twice', () => {
    beforeEach(async () => {
      response = await add({ roleIds: [bar.id, bar.id] });
    });

    it('saves it once', async () => {
      expect(await response.json()).toMatchObject({ roles: [{ id: bar.id, name: 'Bar' }] });
    });
  });

  describe('when no Role is sent', () => {
    beforeEach(async () => {
      response = await add({ roleIds: [] });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });

    it('stores nothing', async () => {
      expect(await storedStaffMembers()).toEqual([]);
    });
  });

  describe("when one of the Roles is another venue's", () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const theirs = await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
      response = await add({ roleIds: [bar.id, theirs.id] });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('stores nothing', async () => {
      expect(await storedStaffMembers()).toEqual([]);
    });
  });

  describe('when one of the Roles is archived', () => {
    beforeEach(async () => {
      await app.db.role.update({ where: { id: kitchen.id }, data: { archivedAt: new Date('2026-01-01T00:00:00Z') } });
      response = await add({ roleIds: [bar.id, kitchen.id] });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('stores nothing', async () => {
      expect(await storedStaffMembers()).toEqual([]);
    });
  });
});
