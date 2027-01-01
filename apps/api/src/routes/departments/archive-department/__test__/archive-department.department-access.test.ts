import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'sam@example.com' };
const OTHER_MANAGER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'jo@example.com' };
const NOW = '2026-11-25T10:00:00.000Z';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam.jones@example.com', phone: null };
const FRIDAY_9_TO_5 = { startsAt: '2026-11-27T09:00:00.000Z', endsAt: '2026-11-27T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/archive and Department Access', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };

  function archiveBar() {
    return app.request('POST', `/api/venues/${venue.id}/departments/${bar.id}/archive`, { as: OWNER });
  }

  function giveAccess() {
    return app.request('PUT', `/api/venues/${venue.id}/managers/${MANAGER.id}/access/${bar.id}`, {
      as: OWNER,
      body: { level: 'edit' },
    });
  }

  function publishedRota(departmentId: string, as = MANAGER) {
    return app.request('GET', `/api/venues/${venue.id}/departments/${departmentId}/published-rotas/${THIS_WEEK}`, {
      as,
    });
  }

  function accessRows() {
    return app.db.departmentAccess
      .findMany({ orderBy: [{ userId: 'asc' }, { level: 'asc' }] })
      .then((rows) => rows.map(({ userId, departmentId, level }) => [userId, departmentId, level]));
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    for (const user of [OWNER, MANAGER, OTHER_MANAGER]) {
      await createUser(app.db, user);
    }
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { firstDepartment: 'Kitchen' })).id);
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: OTHER_MANAGER.id, venueId: venue.id });
    await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK, departmentId: bar.id });
  });

  afterEach(() => app.close());

  describe('when two Managers have access to the Bar and one to the Kitchen', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: bar.id, level: 'edit' });
      await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'view' });
      await giveDepartmentAccess(app.db, { userId: OTHER_MANAGER.id, departmentId: bar.id, level: 'view' });
      response = await publishedRota(bar.id);
      await archiveBar();
    });

    it('had shown the Manager the Bar before', () => {
      expect(response.status).toBe(200);
    });

    it('keeps only the Kitchen access', async () => {
      expect(await accessRows()).toEqual([[MANAGER.id, kitchen.id, 'view']]);
    });

    it('answers the same read as for a Department that does not exist', async () => {
      const archived = await publishedRota(bar.id);
      const missing = await publishedRota(randomUUID());
      expect([archived.status, await archived.json()]).toEqual([404, await missing.json()]);
    });

    it('still shows the Manager the Kitchen', async () => {
      expect((await publishedRota(kitchen.id)).status).toBe(200);
    });

    it('still shows the Owner the Bar’s Published Rota', async () => {
      const read = await publishedRota(bar.id, OWNER);
      expect([read.status, ((await read.json()) as { status: string }).status]).toEqual([200, 'published']);
    });
  });

  describe('when a Manager who had Can edit on the Bar adds a Shift to it after the archive', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: bar.id, level: 'edit' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      await archiveBar();
      response = await app.request('POST', `/api/venues/${venue.id}/departments/${bar.id}/rotas/${THIS_WEEK}/shifts`, {
        as: MANAGER,
        body: { staffMemberId: sam.id, ...FRIDAY_9_TO_5 },
      });
    });

    it('is refused and saves no Shift', async () => {
      expect([response.ok, await app.db.shift.count()]).toEqual([false, 0]);
    });
  });

  describe('when access is given while the Bar is being archived', () => {
    type Requests = (() => Promise<Response>)[];

    async function inOrder(requests: Requests) {
      const lock = await app.holdVenueLock(venue.id);
      return (await lock.releaseInOrder(requests)).map(({ status }) => status);
    }

    it('takes away access given just before', async () => {
      expect([await inOrder([giveAccess, archiveBar]), await accessRows()]).toEqual([[204, 204], []]);
    });

    it('refuses access given just after', async () => {
      expect([await inOrder([archiveBar, giveAccess]), await accessRows()]).toEqual([[204, 404], []]);
    });
  });
});
