import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDepartment,
  createManagerFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const EDITOR = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'editor@example.com' };
const VIEWER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'viewer@example.com' };
const BAR_EDITOR = { id: '3a5c7e9f-1b2d-4c6e-8f0a-4b6d8f0a2c4e', email: 'bar-editor@example.com' };
const WEEK = '2026-12-21';

describe('GET /api/venues/:venueId/departments/:departmentId/comparisons/:weekStart: who may ask', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, OTHER_OWNER, EDITOR, VIEWER, BAR_EDITOR]) {
      await createUser(app.db, user);
    }
    venueId = (await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id)).id)).id;
    kitchen = await firstDepartmentOf(app.db, venueId);
    const bar = await createDepartment(app.db, { venueId, name: 'Bar' });
    for (const [manager, departmentId, level] of [
      [EDITOR, kitchen.id, 'edit'],
      [VIEWER, kitchen.id, 'view'],
      [BAR_EDITOR, bar.id, 'edit'],
    ] as const) {
      await createManagerFor(app.db, { userId: manager.id, venueId });
      await giveDepartmentAccess(app.db, { userId: manager.id, departmentId, level });
    }
  });

  afterEach(() => app.close());

  type AskArguments = { as?: { id: string; email: string }; venue?: string; departmentId?: string };

  async function ask({ as, venue = venueId, departmentId = kitchen.id }: AskArguments) {
    const response = await app.request('GET', `/api/venues/${venue}/departments/${departmentId}/comparisons/${WEEK}`, {
      ...(as && { as }),
    });
    return response.status;
  }

  it('answers the Owner', async () => {
    expect(await ask({ as: OWNER })).toBe(200);
  });

  it('answers a Manager with Can edit on the Department', async () => {
    expect(await ask({ as: EDITOR })).toBe(200);
  });

  it('refuses a Manager with Can view, who never sees Drafts, with a 404', async () => {
    expect(await ask({ as: VIEWER })).toBe(404);
  });

  it('refuses a Manager with Can edit on another Department only, with a 404', async () => {
    expect(await ask({ as: BAR_EDITOR })).toBe(404);
  });

  it('refuses someone signed out, with a 401', async () => {
    expect(await ask({})).toBe(401);
  });

  describe('when a member of another venue requests it', () => {
    let otherVenueId: string;

    beforeEach(async () => {
      otherVenueId = (await createVenueFor(app.db, OTHER_OWNER.id)).id;
    });

    it('gets a 404', async () => {
      expect(await ask({ as: OTHER_OWNER })).toBe(404);
    });

    it('gets a 404 for the Department under their own Venue', async () => {
      expect(await ask({ as: OTHER_OWNER, venue: otherVenueId })).toBe(404);
    });
  });

  describe('when the Department is archived', () => {
    beforeEach(async () => {
      await app.db.department.update({
        where: { id: kitchen.id },
        data: { archivedAt: new Date('2026-12-01T00:00:00Z') },
      });
    });

    it('is a 404', async () => {
      expect(await ask({ as: OWNER })).toBe(404);
    });
  });
});
