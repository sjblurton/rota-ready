import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDepartment,
  createManagerFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToFree,
  moveVenueToPreview,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'sam@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const OTHER_MANAGER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'other-manager@example.com' };

describe('PUT /api/venues/:venueId/managers/:managerId/access/:departmentId', () => {
  let app: TestApp;
  let venue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, MANAGER, OTHER_OWNER, OTHER_MANAGER]) {
      await createUser(app.db, user);
    }
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { firstDepartment: 'Kitchen' })).id);
    otherVenue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' })).id,
    );
    kitchen = await firstDepartmentOf(app.db, venue.id);
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    await createManagerFor(app.db, { userId: OTHER_MANAGER.id, venueId: otherVenue.id });
  });

  afterEach(() => app.close());

  type SetAccessArguments = {
    as?: { id: string; email: string };
    managerId?: string;
    departmentId?: string;
    venueId?: string;
  };

  function setAccess(
    level: string,
    { as = OWNER, managerId = MANAGER.id, departmentId = kitchen.id, venueId = venue.id }: SetAccessArguments = {},
  ) {
    return app.request('PUT', `/api/venues/${venueId}/managers/${managerId}/access/${departmentId}`, {
      as,
      body: { level },
    });
  }

  function levelsOf(userId: string) {
    return app.db.departmentAccess
      .findMany({ where: { userId }, orderBy: { departmentId: 'asc' } })
      .then((rows) => rows.map(({ departmentId, level }) => [departmentId, level]));
  }

  describe('when the Owner gives Can edit, then Can view, then No access', () => {
    it('saves Can edit', async () => {
      response = await setAccess('edit');
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([204, [[kitchen.id, 'edit']]]);
    });

    it('changes it to Can view', async () => {
      await setAccess('edit');
      await setAccess('view');
      expect(await levelsOf(MANAGER.id)).toEqual([[kitchen.id, 'view']]);
    });

    it('takes the row away for No access', async () => {
      await setAccess('edit');
      response = await setAccess('none');
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([204, []]);
    });
  });

  describe('when two Managers get Can edit on the same Department', () => {
    let second: { id: string; email: string };

    beforeEach(async () => {
      second = { id: randomUUID(), email: 'second@example.com' };
      await createUser(app.db, second);
      await createManagerFor(app.db, { userId: second.id, venueId: venue.id });
      await setAccess('edit');
      await setAccess('edit', { managerId: second.id });
    });

    it('keeps both', async () => {
      expect([await levelsOf(MANAGER.id), await levelsOf(second.id)]).toEqual([
        [[kitchen.id, 'edit']],
        [[kitchen.id, 'edit']],
      ]);
    });
  });

  describe('when two changes arrive at once', () => {
    beforeEach(async () => {
      await Promise.all([setAccess('view'), setAccess('edit')]);
    });

    it('keeps one row, whichever saved last', async () => {
      expect(await levelsOf(MANAGER.id)).toHaveLength(1);
    });
  });

  describe('when the level is not one of the three', () => {
    beforeEach(async () => {
      response = await setAccess('owner');
    });

    it('responds with 400 and saves nothing', async () => {
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([400, []]);
    });
  });

  describe('when the Department is archived', () => {
    beforeEach(async () => {
      await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await app.db.department.update({
        where: { id: kitchen.id },
        data: { archivedAt: new Date('2026-01-05T12:00:00.000Z') },
      });
      response = await setAccess('edit');
    });

    it('responds with 404 and saves nothing', async () => {
      expect([response.status, await response.json(), await levelsOf(MANAGER.id)]).toEqual([
        404,
        { code: 'not_found' },
        [],
      ]);
    });
  });

  describe("when the Department is another Venue's", () => {
    beforeEach(async () => {
      response = await setAccess('edit', { departmentId: (await firstDepartmentOf(app.db, otherVenue.id)).id });
    });

    it('responds with 404 and saves nothing', async () => {
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([404, []]);
    });
  });

  describe.each([
    ['the Owner', () => OWNER.id],
    ['a Manager of another Venue', () => OTHER_MANAGER.id],
    ['nobody', () => randomUUID()],
  ])('when the person is %s', (_who, idOf) => {
    beforeEach(async () => {
      response = await setAccess('edit', { managerId: idOf() });
    });

    it('responds with 404 and saves nothing', async () => {
      expect([response.status, await response.json(), await app.db.departmentAccess.count()]).toEqual([
        404,
        { code: 'not_found' },
        0,
      ]);
    });
  });

  describe('when the Venue is on Free', () => {
    beforeEach(async () => {
      await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'view' });
      await moveVenueToFree(app.db, venue.id);
      response = await setAccess('edit');
    });

    it('responds with 403 not_in_plan and keeps the access it had', async () => {
      expect([response.status, await response.json(), await levelsOf(MANAGER.id)]).toEqual([
        403,
        { code: 'not_in_plan' },
        [[kitchen.id, 'view']],
      ]);
    });
  });

  describe('when the Venue is on Preview, which includes everything Pro does', () => {
    beforeEach(async () => {
      await moveVenueToPreview(app.db, venue.id);
      response = await setAccess('edit');
    });

    it('responds with 204 and saves the access', async () => {
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([204, [[kitchen.id, 'edit']]]);
    });
  });

  describe.each([
    ['the Manager themself', () => MANAGER],
    ['the Owner of another Venue', () => OTHER_OWNER],
    ['a Manager of another Venue', () => OTHER_MANAGER],
  ])('when %s asks', (_who, whoOf) => {
    beforeEach(async () => {
      response = await setAccess('edit', { as: whoOf() });
    });

    it('responds with 404 and saves nothing', async () => {
      expect([response.status, await levelsOf(MANAGER.id)]).toEqual([404, []]);
    });
  });
});
