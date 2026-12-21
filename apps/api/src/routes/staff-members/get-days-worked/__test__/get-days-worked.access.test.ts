import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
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
const NO_ACCESS = { id: '3a5c7e9f-1b2d-4c6e-8f0a-4b6d8f0a2c4e', email: 'no-access@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const WEEK = '2026-12-28';

describe('GET /api/venues/:venueId/staff-members/:staffMemberId/days-worked/:weekStart: who may ask', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, OTHER_OWNER, EDITOR, VIEWER, NO_ACCESS]) {
      await createUser(app.db, user);
    }
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const department = await firstDepartmentOf(app.db, venue.id);
    for (const [manager, level] of [
      [EDITOR, 'edit'],
      [VIEWER, 'view'],
    ] as const) {
      await createManagerFor(app.db, { userId: manager.id, venueId: venue.id });
      await giveDepartmentAccess(app.db, { userId: manager.id, departmentId: department.id, level });
    }
    await createManagerFor(app.db, { userId: NO_ACCESS.id, venueId: venue.id });
  });

  afterEach(() => app.close());

  type AskArguments = { as?: { id: string; email: string }; venueId?: string; staffMemberId?: string };

  async function ask({ as, venueId = venue.id, staffMemberId = sam.id }: AskArguments) {
    const response = await app.request(
      'GET',
      `/api/venues/${venueId}/staff-members/${staffMemberId}/days-worked/${WEEK}`,
      {
        ...(as && { as }),
      },
    );
    return response.status;
  }

  it('answers the Owner', async () => {
    expect(await ask({ as: OWNER })).toBe(200);
  });

  it('answers a Manager with Can edit', async () => {
    expect(await ask({ as: EDITOR })).toBe(200);
  });

  it('refuses a Manager with Can view, with a 403', async () => {
    expect(await ask({ as: VIEWER })).toBe(403);
  });

  it('refuses a Manager with No access, with a 403', async () => {
    expect(await ask({ as: NO_ACCESS })).toBe(403);
  });

  it('refuses someone signed out, with a 401', async () => {
    expect(await ask({})).toBe(401);
  });

  describe('when the Owner of another Venue asks', () => {
    it('gets a 404', async () => {
      expect(await ask({ as: OTHER_OWNER })).toBe(404);
    });
  });

  describe('when the Owner asks for a Staff Member of another Venue through their own Venue', () => {
    it('gets a 404', async () => {
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const stranger = await createActiveStaffMember(app.db, otherVenue.id, JO);
      expect(await ask({ as: OWNER, staffMemberId: stranger.id })).toBe(404);
    });
  });

  describe('when the Owner asks for a Staff Member who does not exist', () => {
    it('gets a 404', async () => {
      expect(await ask({ as: OWNER, staffMemberId: randomUUID() })).toBe(404);
    });
  });

  describe('when the Owner asks for an archived Staff Member', () => {
    it('gets a 404', async () => {
      const archived = await createArchivedStaffMember(app.db, venue.id, { name: JO.name, role: JO.role, phone: null });
      expect(await ask({ as: OWNER, staffMemberId: archived.id })).toBe(404);
    });
  });
});
