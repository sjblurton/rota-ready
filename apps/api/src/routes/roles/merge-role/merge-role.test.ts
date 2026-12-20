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
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' });
    barStaff = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar staff' });
  });

  afterEach(() => app.close());

  type MergePathArguments = { venueId: string; roleId: string };

  function mergePath({ venueId, roleId }: MergePathArguments) {
    return `/api/venues/${venueId}/roles/${roleId}/merge`;
  }

  async function roleNamesIn(venueId: string) {
    const roles = await app.db.role.findMany({ where: { venueId }, orderBy: { name: 'asc' } });
    return roles.map(({ name }) => name);
  }

  async function shiftRolesIn(weekStart: string) {
    const rota = await app.request('GET', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${weekStart}`, {
      as: OWNER,
    });
    const { shifts } = (await rota.json()) as { shifts: { role: string }[] };
    return shifts.map(({ role }) => role);
  }

  async function rolesWorkedBy(staffMemberId: string) {
    const rows = await app.db.staffMemberRole.findMany({
      where: { staffMemberId },
      include: { role: true },
    });
    return rows.map(({ role }) => role.name);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: barStaff.id }), {
        body: { intoRoleId: bar.id },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let floor: { id: string };
    let waiting: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      waiting = await createRole(app.db, { venueId: otherVenue.id, name: 'Waiting' });
      response = await app.request('POST', mergePath({ venueId: otherVenue.id, roleId: waiting.id }), {
        as: OWNER,
        body: { intoRoleId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Roles unchanged", async () => {
      expect(await roleNamesIn(otherVenue.id)).toEqual(['Floor', 'Waiting']);
    });
  });

  describe("when the Owner merges into another venue's Role", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: barStaff.id }), {
        as: OWNER,
        body: { intoRoleId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps both of their own Roles', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar', 'Bar staff']);
    });
  });

  describe("when the Owner merges another venue's Role into their own", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: floor.id }), {
        as: OWNER,
        body: { intoRoleId: bar.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Role in place", async () => {
      expect(await roleNamesIn(otherVenue.id)).toEqual(['Floor']);
    });
  });

  describe('when the Owner merges a Role into itself', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { intoRoleId: bar.id },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the Role', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar', 'Bar staff']);
    });
  });

  describe('when the Role to merge into is in another Department', () => {
    beforeEach(async () => {
      const drinks = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Drinks' });
      const barista = await createRole(app.db, { venueId: ownVenue.id, name: 'Barista', departmentId: drinks.id });
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { intoRoleId: barista.id },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the Role', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar', 'Bar staff', 'Barista']);
    });
  });

  describe('when no Role to merge into is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: barStaff.id }), {
        as: OWNER,
        body: { intoRoleId: '' },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the merged Role is on Staff Members and on past and future Shifts', () => {
    let sam: { id: string };
    let alex: { id: string };

    beforeEach(async () => {
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      alex = await createActiveStaffMember(app.db, ownVenue.id, ALEX);
      await app.db.staffMemberRole.create({ data: { staffMemberId: alex.id, roleId: barStaff.id } });
      const pastRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: PAST_WEEK });
      const futureRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: FUTURE_WEEK });
      await createShift(app.db, {
        rota: pastRota,
        staffMemberId: sam.id,
        startsAt: '2025-12-30T17:00:00.000Z',
        endsAt: '2025-12-30T23:00:00.000Z',
        role: 'Bar staff',
      });
      await createShift(app.db, {
        rota: futureRota,
        staffMemberId: alex.id,
        startsAt: '2026-01-13T17:00:00.000Z',
        endsAt: '2026-01-13T23:00:00.000Z',
        role: 'Bar staff',
      });
    });

    describe('when the Owner merges it into another Role', () => {
      beforeEach(async () => {
        response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: barStaff.id }), {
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
        expect(await rolesWorkedBy(sam.id)).toEqual(['Bar']);
      });

      it('leaves someone who worked both with the kept one once', async () => {
        expect(await rolesWorkedBy(alex.id)).toEqual(['Bar']);
      });
    });
  });

  describe('when the merged Role has a Shift Need', () => {
    let shiftNeedsPath: string;

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue.id);
      shiftNeedsPath = `/api/venues/${ownVenue.id}/departments/${bar.departmentId}/shift-needs`;
      await app.request('POST', shiftNeedsPath, {
        as: OWNER,
        body: { weekday: FRIDAY, roleId: barStaff.id, startTime: '18:00', endTime: null, headcount: 2 },
      });
      response = await app.request('POST', mergePath({ venueId: ownVenue.id, roleId: barStaff.id }), {
        as: OWNER,
        body: { intoRoleId: bar.id },
      });
    });

    it('moves the Shift Need to the kept Role', async () => {
      const shiftNeeds = (await (await app.request('GET', shiftNeedsPath, { as: OWNER })).json()) as {
        roleId: string;
      }[];
      expect(shiftNeeds.map(({ roleId }) => roleId)).toEqual([bar.id]);
    });
  });
});
