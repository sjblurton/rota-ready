import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const PAST_WEEK = '2025-12-29';
const FUTURE_WEEK = '2026-01-12';

describe('PATCH /api/venues/:venueId/roles/:roleId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let bar: { id: string; departmentId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' });
  });

  afterEach(() => app.close());

  type RolePathArguments = { venueId: string; roleId: string };

  function rolePath({ venueId, roleId }: RolePathArguments) {
    return `/api/venues/${venueId}/roles/${roleId}`;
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

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        body: { name: 'Bar staff' },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('PATCH', rolePath({ venueId: otherVenue.id, roleId: floor.id }), {
        as: OWNER,
        body: { name: 'Waiting' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Role unchanged", async () => {
      expect(await roleNamesIn(otherVenue.id)).toEqual(['Floor']);
    });
  });

  describe("when the Owner renames another venue's Role through their own venue", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: floor.id }), {
        as: OWNER,
        body: { name: 'Waiting' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Role unchanged", async () => {
      expect(await roleNamesIn(otherVenue.id)).toEqual(['Floor']);
    });
  });

  describe('when the Role id is not a uuid', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: 'bar' }), {
        as: OWNER,
        body: { name: 'Bar staff' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Role is on a Staff Member and on past and future Shifts', () => {
    beforeEach(async () => {
      const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      const pastRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: PAST_WEEK });
      const futureRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: FUTURE_WEEK });
      await createShift(app.db, {
        rota: pastRota,
        staffMemberId: sam.id,
        startsAt: '2025-12-30T17:00:00.000Z',
        endsAt: '2025-12-30T23:00:00.000Z',
        role: 'Bar',
      });
      await createShift(app.db, {
        rota: futureRota,
        staffMemberId: sam.id,
        startsAt: '2026-01-13T17:00:00.000Z',
        endsAt: '2026-01-13T23:00:00.000Z',
        role: 'Bar',
      });
    });

    describe('when the Owner renames it', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
          as: OWNER,
          body: { name: ' Bar staff ' },
        });
      });

      it('responds with 200 and the Role, trimmed', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          { id: bar.id, name: 'Bar staff', departmentId: bar.departmentId },
        ]);
      });

      it("changes the Staff Member's usual Role", async () => {
        const staff = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members`, { as: OWNER });
        expect(await staff.json()).toEqual([expect.objectContaining({ usualRole: { id: bar.id, name: 'Bar staff' } })]);
      });

      it('changes it on the past Shift', async () => {
        expect(await shiftRolesIn(PAST_WEEK)).toEqual(['Bar staff']);
      });

      it('changes it on the future Shift', async () => {
        expect(await shiftRolesIn(FUTURE_WEEK)).toEqual(['Bar staff']);
      });
    });
  });

  describe('when the Owner changes only its case', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { name: 'BAR' },
      });
    });

    it('responds with 200 and the new spelling', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: bar.id, name: 'BAR', departmentId: bar.departmentId },
      ]);
    });
  });

  describe("when another of the venue's Roles has the name in another case", () => {
    beforeEach(async () => {
      await createRole(app.db, { venueId: ownVenue.id, name: 'Floor' });
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { name: 'floor' },
      });
    });

    it('responds with 409 and the role_name_taken code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'role_name_taken' }]);
    });

    it('keeps both names', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar', 'Floor']);
    });
  });

  describe('when another tab adds a Role with the name while the Owner waits', () => {
    let lock: VenueLock;

    beforeEach(async () => {
      lock = await app.holdVenueLock(ownVenue.id);
      const pending = app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { name: 'Floor' },
      });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.role.create({
          data: { venueId: ownVenue.id, departmentId: bar.departmentId, name: 'Floor', nameKey: 'floor' },
        }),
      );
      response = await pending;
    });

    it('refuses the Owner with 409 and the role_name_taken code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'role_name_taken' }]);
    });

    it('keeps both names', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar', 'Floor']);
    });
  });

  describe('when only another venue has the name', () => {
    beforeEach(async () => {
      await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { name: 'Floor' },
      });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe.each([
    { scenario: 'the name is blank', name: ' '.repeat(3) },
    { scenario: 'the name is over 50 characters', name: 'x'.repeat(51) },
  ])('when $scenario', ({ name }) => {
    beforeEach(async () => {
      response = await app.request('PATCH', rolePath({ venueId: ownVenue.id, roleId: bar.id }), {
        as: OWNER,
        body: { name },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the old name', async () => {
      expect(await roleNamesIn(ownVenue.id)).toEqual(['Bar']);
    });
  });
});
