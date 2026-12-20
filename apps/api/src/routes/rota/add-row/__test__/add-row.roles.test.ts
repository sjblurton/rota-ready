import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };

interface Role {
  id: string;
  name: string;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows with a Role', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: Role;
  let bartender: Role;
  let barback: Role;
  let alex: { id: string };

  function rotaPath() {
    return `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
  }

  async function rowsOnRota() {
    const rota = await app.request('GET', rotaPath(), { as: OWNER });
    return ((await rota.json()) as { rows: { staffMemberId: string }[] }).rows;
  }

  async function alexsRoles() {
    const list = await app.request('GET', `/api/venues/${venue.id}/staff-members`, { as: OWNER });
    const staffMembers = (await list.json()) as { id: string; usualRole: Role; roles: Role[] }[];
    const { usualRole, roles } = staffMembers.find(({ id }) => id === alex.id) ?? { roles: [] };
    return { usualRole, roles };
  }

  function addAlexsRow(roleId: unknown, as = OWNER) {
    return app.request('POST', `${rotaPath()}/rows`, { as, body: { staffMemberId: alex.id, roleId } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    chef = await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    barback = await createRole(app.db, { venueId: venue.id, name: 'Barback', departmentId: bar.id });
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
  });

  afterEach(() => app.close());

  describe("when the Owner adds Alex from Bar to Kitchen's Rota as a Chef", () => {
    beforeEach(async () => {
      response = await addAlexsRow(chef.id);
    });

    it('responds with 201 and the row', async () => {
      expect([response.status, await response.json()]).toEqual([201, { staffMemberId: alex.id }]);
    });

    it('lists Alex on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([{ staffMemberId: alex.id }]);
    });

    it('adds Chef to their Roles and keeps Bartender as their usual Role', async () => {
      expect(await alexsRoles()).toEqual({
        usualRole: { id: bartender.id, name: 'Bartender' },
        roles: [
          { id: bartender.id, name: 'Bartender' },
          { id: chef.id, name: 'Chef' },
        ],
      });
    });
  });

  describe("when Alex is already on Kitchen's Rota and the Owner gives them a new Kitchen Role from a Shift", () => {
    let runner: Role;

    beforeEach(async () => {
      await addAlexsRow(chef.id);
      runner = await createRole(app.db, { venueId: venue.id, name: 'Runner', departmentId: kitchen.id });
      response = await addAlexsRow(runner.id);
    });

    it('responds with 201 and the row', async () => {
      expect([response.status, await response.json()]).toEqual([201, { staffMemberId: alex.id }]);
    });

    it('keeps one row for Alex on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([{ staffMemberId: alex.id }]);
    });

    it('adds Runner to their Roles', async () => {
      expect((await alexsRoles()).roles).toEqual([
        { id: bartender.id, name: 'Bartender' },
        { id: chef.id, name: 'Chef' },
        { id: runner.id, name: 'Runner' },
      ]);
    });
  });

  describe("when the Role is one of another Department's", () => {
    beforeEach(async () => {
      response = await addAlexsRow(barback.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('lists nobody on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([]);
    });

    it("leaves Alex's Roles as they were", async () => {
      expect((await alexsRoles()).roles).toEqual([{ id: bartender.id, name: 'Bartender' }]);
    });
  });

  describe('when the Role is archived', () => {
    beforeEach(async () => {
      await app.db.role.update({ where: { id: chef.id }, data: { archivedAt: new Date('2026-01-01T00:00:00Z') } });
      response = await addAlexsRow(chef.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Alex's Roles as they were", async () => {
      expect((await alexsRoles()).roles).toEqual([{ id: bartender.id, name: 'Bartender' }]);
    });
  });

  describe('when the Role id is not a uuid', () => {
    beforeEach(async () => {
      response = await addAlexsRow('chef');
    });

    it('responds with 400 invalid_request', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addAlexsRow(chef.id, OTHER_OWNER);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Alex's Roles as they were", async () => {
      expect((await alexsRoles()).roles).toEqual([{ id: bartender.id, name: 'Bartender' }]);
    });
  });
});
