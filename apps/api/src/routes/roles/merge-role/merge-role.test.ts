import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar staff', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const PAST_WEEK = '2025-12-29';
const FUTURE_WEEK = '2026-01-12';
const FRIDAY = 5;

describe('POST /api/venues/:venueId/roles/:roleId/merge', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let bar: { id: string; departmentId: string };
  let barStaff: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venue: ownVenue, name: 'Bar' });
    barStaff = await createRole(app.db, { venue: ownVenue, name: 'Bar staff' });
  });

  afterEach(() => app.close());

  function mergePath(venue: { id: string }, role: { id: string }) {
    return `/api/venues/${venue.id}/roles/${role.id}/merge`;
  }

  async function roleNamesIn(venue: { id: string }) {
    const roles = await app.db.role.findMany({ where: { venueId: venue.id }, orderBy: { name: 'asc' } });
    return roles.map(({ name }) => name);
  }

  async function shiftRolesIn(weekStart: string) {
    const rota = await app.request('GET', `${await firstDepartmentPath(app.db, ownVenue)}/rotas/${weekStart}`, {
      as: OWNER,
    });
    const { shifts } = (await rota.json()) as { shifts: { role: string }[] };
    return shifts.map(({ role }) => role);
  }

  async function rolesWorkedBy(staffMember: { id: string }) {
    const rows = await app.db.staffMemberRole.findMany({
      where: { staffMemberId: staffMember.id },
      include: { role: true },
    });
    return rows.map(({ role }) => role.name);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath(ownVenue, barStaff), { body: { intoRoleId: bar.id } });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let floor: { id: string };
    let waiting: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venue: otherVenue, name: 'Floor' });
      waiting = await createRole(app.db, { venue: otherVenue, name: 'Waiting' });
      response = await app.request('POST', mergePath(otherVenue, waiting), {
        as: OWNER,
        body: { intoRoleId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Roles unchanged", async () => {
      expect(await roleNamesIn(otherVenue)).toEqual(['Floor', 'Waiting']);
    });
  });

  describe("when the Owner merges into another venue's Role", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venue: otherVenue, name: 'Floor' });
      response = await app.request('POST', mergePath(ownVenue, barStaff), {
        as: OWNER,
        body: { intoRoleId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps both of their own Roles', async () => {
      expect(await roleNamesIn(ownVenue)).toEqual(['Bar', 'Bar staff']);
    });
  });

  describe("when the Owner merges another venue's Role into their own", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venue: otherVenue, name: 'Floor' });
      response = await app.request('POST', mergePath(ownVenue, floor), { as: OWNER, body: { intoRoleId: bar.id } });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Role in place", async () => {
      expect(await roleNamesIn(otherVenue)).toEqual(['Floor']);
    });
  });

  describe('when the Owner merges a Role into itself', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath(ownVenue, bar), { as: OWNER, body: { intoRoleId: bar.id } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the Role', async () => {
      expect(await roleNamesIn(ownVenue)).toEqual(['Bar', 'Bar staff']);
    });
  });

  describe('when the Role to merge into is in another Department', () => {
    beforeEach(async () => {
      const drinks = await createDepartment(app.db, { venue: ownVenue, name: 'Drinks' });
      const barista = await createRole(app.db, { venue: ownVenue, name: 'Barista', department: drinks });
      response = await app.request('POST', mergePath(ownVenue, bar), { as: OWNER, body: { intoRoleId: barista.id } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the Role', async () => {
      expect(await roleNamesIn(ownVenue)).toEqual(['Bar', 'Bar staff', 'Barista']);
    });
  });

  describe('when no Role to merge into is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath(ownVenue, barStaff), { as: OWNER, body: { intoRoleId: '' } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the merged Role is on Staff Members and on past and future Shifts', () => {
    let sam: { id: string };
    let alex: { id: string };

    beforeEach(async () => {
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      alex = await createActiveStaffMember(app.db, ownVenue, ALEX);
      await app.db.staffMemberRole.create({ data: { staffMemberId: alex.id, roleId: barStaff.id } });
      const pastRota = await createRotaFor(app.db, { venue: ownVenue, weekStart: PAST_WEEK });
      const futureRota = await createRotaFor(app.db, { venue: ownVenue, weekStart: FUTURE_WEEK });
      await createShift(app.db, {
        rota: pastRota,
        staffMember: sam,
        startsAt: '2025-12-30T17:00:00.000Z',
        endsAt: '2025-12-30T23:00:00.000Z',
        role: 'Bar staff',
      });
      await createShift(app.db, {
        rota: futureRota,
        staffMember: alex,
        startsAt: '2026-01-13T17:00:00.000Z',
        endsAt: '2026-01-13T23:00:00.000Z',
        role: 'Bar staff',
      });
    });

    describe('when the Owner merges it into another Role', () => {
      beforeEach(async () => {
        response = await app.request('POST', mergePath(ownVenue, barStaff), {
          as: OWNER,
          body: { intoRoleId: bar.id },
        });
      });

      it('responds with 200 and the Role kept', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          { id: bar.id, name: 'Bar', departmentId: bar.departmentId },
        ]);
      });

      it('removes the merged Role', async () => {
        const roles = await app.request('GET', `/api/venues/${ownVenue.id}/roles`, { as: OWNER });
        expect(await roles.json()).toEqual([{ id: bar.id, name: 'Bar', departmentId: bar.departmentId }]);
      });

      it('moves the usual Role of everyone who had it', async () => {
        const staff = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members`, { as: OWNER });
        const usualRoles = ((await staff.json()) as { usualRole: { name: string } }[]).map(
          ({ usualRole }) => usualRole.name,
        );
        expect(usualRoles).toEqual(['Bar', 'Bar']);
      });

      it('moves the past Shift', async () => {
        expect(await shiftRolesIn(PAST_WEEK)).toEqual(['Bar']);
      });

      it('moves the future Shift', async () => {
        expect(await shiftRolesIn(FUTURE_WEEK)).toEqual(['Bar']);
      });

      it('gives someone who worked only the merged Role the kept one', async () => {
        expect(await rolesWorkedBy(sam)).toEqual(['Bar']);
      });

      it('leaves someone who worked both with the kept one once', async () => {
        expect(await rolesWorkedBy(alex)).toEqual(['Bar']);
      });
    });
  });

  describe('when the merged Role has a Shift Need', () => {
    let shiftNeedsPath: string;

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue);
      shiftNeedsPath = `/api/venues/${ownVenue.id}/departments/${bar.departmentId}/shift-needs`;
      await app.request('POST', shiftNeedsPath, {
        as: OWNER,
        body: { weekday: FRIDAY, roleId: barStaff.id, startTime: '18:00', endTime: null, headcount: 2 },
      });
      response = await app.request('POST', mergePath(ownVenue, barStaff), { as: OWNER, body: { intoRoleId: bar.id } });
    });

    it('moves the Shift Need to the kept Role', async () => {
      const shiftNeeds = (await (await app.request('GET', shiftNeedsPath, { as: OWNER })).json()) as {
        roleId: string;
      }[];
      expect(shiftNeeds.map(({ roleId }) => roleId)).toEqual([bar.id]);
    });
  });
});
