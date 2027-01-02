import { randomUUID } from 'node:crypto';
import { departmentAccessLevel } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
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
      body: { level: departmentAccessLevel.edit },
    });
  }

  async function inOrder(requests: (() => Promise<Response>)[]) {
    const lock = await app.holdVenueLock(venue.id);
    return (await lock.releaseInOrder(requests)).map(({ status }) => status);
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
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: bar.id,
        level: departmentAccessLevel.edit,
      });
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: kitchen.id,
        level: departmentAccessLevel.view,
      });
      await giveDepartmentAccess(app.db, {
        userId: OTHER_MANAGER.id,
        departmentId: bar.id,
        level: departmentAccessLevel.view,
      });
      response = await publishedRota(bar.id);
      await archiveBar();
    });

    it('had shown the Manager the Bar before', () => {
      expect(response.status).toBe(200);
    });

    it('keeps only the Kitchen access', async () => {
      expect(await accessRows()).toEqual([[MANAGER.id, kitchen.id, departmentAccessLevel.view]]);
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

  describe('when a Manager still has access to the Bar, archived without losing it', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: bar.id,
        level: departmentAccessLevel.view,
      });
      await app.db.department.update({ where: { id: bar.id }, data: { archivedAt: new Date(NOW) } });
      response = await publishedRota(bar.id);
    });

    it('refuses to show it to them', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when access is given while the Bar is being archived', () => {
    let statuses: number[];

    describe('when it is given just before', () => {
      beforeEach(async () => {
        statuses = await inOrder([giveAccess, archiveBar]);
      });

      it('takes it away', async () => {
        expect([statuses, await accessRows()]).toEqual([[204, 204], []]);
      });
    });

    describe('when it is given just after', () => {
      beforeEach(async () => {
        statuses = await inOrder([archiveBar, giveAccess]);
      });

      it('refuses it', async () => {
        expect([statuses, await accessRows()]).toEqual([[204, 404], []]);
      });
    });
  });
});
