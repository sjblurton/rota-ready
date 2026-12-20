import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createManagerFor,
  createRotaFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToFree,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'sam@example.com' };
const KEPT_MANAGER = { id: '8a2b4c6d-0e1f-4a3b-9c5d-7e9f1a3b5c7d', email: 'jo@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const OTHER_MANAGER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'other-manager@example.com' };

describe('DELETE /api/venues/:venueId/managers/:managerId', () => {
  let app: TestApp;
  let venue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, MANAGER, KEPT_MANAGER, OTHER_OWNER, OTHER_MANAGER]) {
      await createUser(app.db, user);
    }
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { firstDepartment: 'Kitchen' })).id);
    otherVenue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' })).id,
    );
    kitchen = await firstDepartmentOf(app.db, venue.id);
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: KEPT_MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: OTHER_MANAGER.id, venueId: otherVenue.id });
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'edit' });
    await giveDepartmentAccess(app.db, { userId: KEPT_MANAGER.id, departmentId: kitchen.id, level: 'view' });
    await giveDepartmentAccess(app.db, {
      userId: OTHER_MANAGER.id,
      departmentId: (await firstDepartmentOf(app.db, otherVenue.id)).id,
      level: 'edit',
    });
  });

  afterEach(() => app.close());

  function remove(managerId: string, { as = OWNER }: { as?: { id: string; email: string } } = {}) {
    return app.request('DELETE', `/api/venues/${venue.id}/managers/${managerId}`, { as });
  }

  describe('when the Owner removes a Manager who made a draft, and the Venue has Staff Members and a Rota', () => {
    beforeEach(async () => {
      await createActiveStaffMember(app.db, venue.id, { name: 'Ana', role: 'Server', email: null, phone: null });
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-01-05' });
      await app.db.rotaHistoryEntry.create({
        data: {
          venueId: venue.id,
          rotaId: rota.id,
          userId: MANAGER.id,
          kind: 'published',
          occurredAt: new Date('2026-01-05T12:00:00.000Z'),
        },
      });
      await app.db.draftRun.create({
        data: {
          venueId: venue.id,
          departmentId: kitchen.id,
          userId: MANAGER.id,
          weekStart: new Date('2026-01-05'),
          startedAt: new Date('2026-01-01T10:00:00Z'),
          model: 'scripted',
        },
      });
      response = await remove(MANAGER.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('takes the Venue membership and the access, and keeps the other Managers', async () => {
      const members = await app.db.venueMember.findMany({ where: { venueId: venue.id } });
      const access = await app.db.departmentAccess.findMany();
      expect([members.map(({ userId }) => userId).toSorted(), access.map(({ userId }) => userId).toSorted()]).toEqual([
        [OWNER.id, KEPT_MANAGER.id].toSorted(),
        [KEPT_MANAGER.id, OTHER_MANAGER.id].toSorted(),
      ]);
    });

    it('keeps the login, the draft they made, the Staff Members and the Rota', async () => {
      expect([
        await app.db.user.count({ where: { id: MANAGER.id } }),
        await app.db.draftRun.count({ where: { userId: MANAGER.id } }),
        await app.db.staffMember.count({ where: { venueId: venue.id } }),
        await app.db.rota.count({ where: { venueId: venue.id } }),
      ]).toEqual([1, 1, 1, 1]);
    });

    it('keeps their Rota History entries, still pointing at them', async () => {
      expect(await app.db.rotaHistoryEntry.findMany({ select: { userId: true } })).toEqual([{ userId: MANAGER.id }]);
    });

    it('leaves them no Venue at their next request, and no way into this one', async () => {
      const venues = await app.request('GET', '/api/venues', { as: MANAGER });
      const kitchenRoles = await app.request('GET', `/api/venues/${venue.id}/roles`, { as: MANAGER });
      expect([await venues.json(), kitchenRoles.status]).toEqual([[], 404]);
    });

    it('lets them start a Venue of their own, as any login with no Venue can', async () => {
      const created = await app.request('POST', '/api/venues', {
        as: MANAGER,
        body: { name: 'My Own Place', timeZone: 'Europe/London' },
      });
      expect(created.status).toBe(201);
    });
  });

  describe('when the Venue is on Free', () => {
    beforeEach(async () => {
      await moveVenueToFree(app.db, venue.id);
      response = await remove(MANAGER.id);
    });

    it('still removes them', async () => {
      expect([response.status, await app.db.venueMember.count({ where: { userId: MANAGER.id } })]).toEqual([204, 0]);
    });
  });

  describe('when the Owner removes the same Manager twice', () => {
    beforeEach(async () => {
      await remove(MANAGER.id);
      response = await remove(MANAGER.id);
    });

    it('responds with 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    ['the Owner', () => OWNER.id],
    ['a Manager of another Venue', () => OTHER_MANAGER.id],
    ['nobody', () => randomUUID()],
  ])('when the person is %s', (_who, idOf) => {
    beforeEach(async () => {
      response = await remove(idOf());
    });

    it('responds with 404 and removes nobody', async () => {
      expect([response.status, await app.db.venueMember.count()]).toEqual([404, 5]);
    });
  });

  describe.each([
    ['another Manager of the Venue', () => KEPT_MANAGER],
    ['the Owner of another Venue', () => OTHER_OWNER],
    ['a Manager of another Venue', () => OTHER_MANAGER],
  ])('when %s asks', (_who, whoOf) => {
    beforeEach(async () => {
      response = await remove(MANAGER.id, { as: whoOf() });
    });

    it('responds with 404 and removes nobody', async () => {
      expect([response.status, await app.db.venueMember.count()]).toEqual([404, 5]);
    });
  });
});
