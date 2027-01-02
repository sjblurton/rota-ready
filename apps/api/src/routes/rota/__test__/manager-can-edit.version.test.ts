import { departmentAccessLevel, type StaffMember } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createManagerFor,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEXT_WEEK = '2026-01-12';

describe('when a Manager who can edit the Kitchen adds a row in a Role the Staff Member does not have', () => {
  let app: TestApp;
  let venueId: string;
  let sam: { id: string };
  let potWash: { id: string };
  let rowsPath: string;

  function addSam() {
    return app.request('POST', rowsPath, { as: MANAGER, body: { staffMemberId: sam.id, roleId: potWash.id } });
  }

  async function samVersion() {
    const response = await app.request('GET', `/api/venues/${venueId}/staff-members`, { as: MANAGER });
    const staffMembers = (await response.json()) as StaffMember[];
    return staffMembers.map(({ version }) => version);
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id;
    await moveVenueToPreview(app.db, venueId);
    const kitchen = await firstDepartmentOf(app.db, venueId);
    await createRole(app.db, { venueId, name: 'Chef', departmentId: kitchen.id });
    potWash = await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    sam = await createActiveStaffMember(app.db, venueId, {
      name: 'Sam Jones',
      role: 'Chef',
      email: 'sam@example.com',
      phone: null,
    });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER.id,
      departmentId: kitchen.id,
      level: departmentAccessLevel.edit,
    });
    rowsPath = `/api/venues/${venueId}/departments/${kitchen.id}/rotas/${NEXT_WEEK}/rows`;
  });

  afterEach(() => app.close());

  describe('when nothing else is changing', () => {
    beforeEach(async () => {
      await addSam();
    });

    it('lists them at the next version', async () => {
      expect(await samVersion()).toEqual([2]);
    });
  });

  describe('when a change that locks the Venue and then the Staff Member is running', () => {
    let change: string;
    let added: Response;

    beforeEach(async () => {
      const venueLock = await app.holdVenueLock(venueId);
      const adding = addSam();
      await venueLock.waitForBlockedRequest();
      change = await venueLock
        .commitAfter((tx) => tx.$queryRaw`SELECT 1 FROM staff_members WHERE id = ${sam.id}::uuid FOR NO KEY UPDATE`)
        .then(() => 'committed')
        .catch(() => 'failed');
      added = await adding;
    });

    it('lets the change lock the Staff Member and commit', () => {
      expect(change).toBe('committed');
    });

    it('then adds the row', () => {
      expect(added.status).toBe(201);
    });
  });
});
