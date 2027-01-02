import { ROLE_LIMIT, type StaffMember } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRole,
  createUser,
  createVenueFor,
} from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

type RoleName = 'Bar' | 'Floor' | 'Kitchen';

describe('PUT /api/venues/:venueId/staff-members/:staffMemberId/roles', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let roles: Record<RoleName, { id: string; name: string }>;
  let alexId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    roles = {
      Bar: await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' }),
      Floor: await createRole(app.db, { venueId: ownVenue.id, name: 'Floor' }),
      Kitchen: await createRole(app.db, { venueId: ownVenue.id, name: 'Kitchen' }),
    };
    alexId = (await createActiveStaffMember(app.db, ownVenue.id, ALEX)).id;
  });

  afterEach(() => app.close());

  type RolesPathArguments = { venueId: string; staffMemberId: string };

  function rolesPath({ venueId, staffMemberId }: RolesPathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/roles`;
  }

  function asRequest(names: RoleName[], usual: RoleName) {
    return { roleIds: names.map((name) => roles[name].id), usualRoleId: roles[usual].id };
  }

  function role(name: RoleName) {
    return { id: roles[name].id, name };
  }

  async function alexAsListed() {
    const list = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members`, { as: OWNER });
    return ((await list.json()) as StaffMember[]).map(({ usualRole, roles }) => ({ usualRole, roles }))[0];
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        body: asRequest(['Bar'], 'Bar'),
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let samId: string;

    beforeEach(async () => {
      samId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
      response = await app.request('PUT', rolesPath({ venueId: otherVenue.id, staffMemberId: samId }), {
        as: OWNER,
        body: asRequest(['Bar'], 'Bar'),
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Staff Member's Roles unchanged", async () => {
      const list = await app.request('GET', `/api/venues/${otherVenue.id}/staff-members`, { as: OTHER_OWNER });
      expect(((await list.json()) as StaffMember[]).map(({ roles }) => roles.map(({ name }) => name))).toEqual([
        ['Kitchen'],
      ]);
    });
  });

  describe("when the Owner sends another venue's Staff Member ID through their own venue's URL", () => {
    beforeEach(async () => {
      const samId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: samId }), {
        as: OWNER,
        body: asRequest(['Bar'], 'Bar'),
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    { scenario: 'does not exist', staffMemberId: () => Promise.resolve(randomUUID()) },
    { scenario: 'ID is not a UUID', staffMemberId: () => Promise.resolve('not-a-uuid') },
    {
      scenario: 'is archived',
      staffMemberId: async (venueId: string) =>
        (await createArchivedStaffMember(app.db, venueId, { ...SAM, name: 'Jo Archived' })).id,
    },
  ])('when the Staff Member $scenario', ({ staffMemberId }) => {
    beforeEach(async () => {
      response = await app.request(
        'PUT',
        rolesPath({ venueId: ownVenue.id, staffMemberId: await staffMemberId(ownVenue.id) }),
        {
          as: OWNER,
          body: asRequest(['Bar'], 'Bar'),
        },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Owner gives Alex a second Role', () => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: asRequest(['Floor', 'Bar'], 'Bar'),
      });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('returns Alex with both Roles, sorted by name, and the same usual Role', async () => {
      expect(await response.json()).toEqual({
        id: alexId,
        name: ALEX.name,
        email: ALEX.email,
        phone: ALEX.phone,
        targetHours: null,
        maximumHours: null,
        version: 2,
        note: null,
        usualRole: role('Bar'),
        roles: [role('Bar'), role('Floor')],
      });
    });

    it('keeps both Roles', async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Bar'), roles: [role('Bar'), role('Floor')] });
    });

    describe('and then swaps Bar for Kitchen as the usual Role', () => {
      beforeEach(async () => {
        response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
          as: OWNER,
          body: asRequest(['Floor', 'Kitchen'], 'Kitchen'),
        });
      });

      it('replaces the Roles Alex can work and their usual Role', async () => {
        expect(await alexAsListed()).toEqual({
          usualRole: role('Kitchen'),
          roles: [role('Floor'), role('Kitchen')],
        });
      });
    });
  });

  describe.each([
    { scenario: 'Kitchen was not shown', shown: ['Bar', 'Floor'], kept: ['Bar', 'Floor', 'Kitchen'] },
    { scenario: 'Kitchen was shown and left unticked', shown: ['Bar', 'Floor', 'Kitchen'], kept: ['Bar', 'Floor'] },
  ] satisfies { scenario: string; shown: RoleName[]; kept: RoleName[] }[])(
    'when Alex also works Kitchen and $scenario',
    ({ shown, kept }) => {
      beforeEach(async () => {
        const path = rolesPath({ venueId: ownVenue.id, staffMemberId: alexId });
        await app.request('PUT', path, { as: OWNER, body: asRequest(['Bar', 'Kitchen'], 'Bar') });
        response = await app.request('PUT', path, {
          as: OWNER,
          body: { ...asRequest(['Bar', 'Floor'], 'Bar'), shownRoleIds: shown.map((name) => roles[name].id) },
        });
      });

      it(`leaves Alex with ${kept.join(', ')}`, async () => {
        expect(await alexAsListed()).toEqual({ usualRole: role('Bar'), roles: kept.map(role) });
      });
    },
  );

  describe('when the Owner was shown more Roles than a Venue can have, some since archived', () => {
    beforeEach(async () => {
      const archivedElsewhere = Array.from({ length: ROLE_LIMIT }, () => randomUUID());
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { ...asRequest(['Floor'], 'Floor'), shownRoleIds: [roles.Bar.id, roles.Floor.id, ...archivedElsewhere] },
      });
    });

    it('saves the Roles', async () => {
      expect([response.status, await alexAsListed()]).toEqual([
        200,
        { usualRole: role('Floor'), roles: [role('Floor')] },
      ]);
    });
  });

  describe('when the Owner sends the same Role twice', () => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: asRequest(['Floor', 'Floor'], 'Floor'),
      });
    });

    it('stores it once', async () => {
      expect(await response.json()).toMatchObject({ usualRole: role('Floor'), roles: [role('Floor')] });
    });
  });

  describe.each([
    { scenario: 'no Roles', body: () => ({ roleIds: [], usualRoleId: roles.Bar.id }) },
    { scenario: 'a usual Role that is not one of their Roles', body: () => asRequest(['Floor'], 'Bar') },
    { scenario: 'no usual Role', body: () => ({ roleIds: [roles.Bar.id] }) },
  ])('when the Owner sends $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: body(),
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it("leaves Alex's Roles unchanged", async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Bar'), roles: [role('Bar')] });
    });
  });

  describe.each([
    {
      scenario: 'belongs to another venue',
      roleId: async () => (await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' })).id,
    },
    {
      scenario: 'is archived',
      roleId: async () =>
        (
          await app.db.role.update({
            where: { id: roles.Floor.id },
            data: { archivedAt: new Date('2026-01-05T11:00:00.000Z') },
          })
        ).id,
    },
  ])('when one of the Roles $scenario', ({ roleId }) => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { roleIds: [roles.Bar.id, await roleId()], usualRoleId: roles.Bar.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Alex's Roles unchanged", async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Bar'), roles: [role('Bar')] });
    });
  });

  describe('when another request archives Floor while the Owner gives it to Alex', () => {
    let lock: VenueLock;

    beforeEach(async () => {
      lock = await app.holdVenueLock(ownVenue.id);
      const pending = app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: asRequest(['Bar', 'Floor'], 'Bar'),
      });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.role.update({ where: { id: roles.Floor.id }, data: { archivedAt: new Date('2026-01-05T11:00:00.000Z') } }),
      );
      response = await pending;
    });

    it('refuses with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Alex's Roles unchanged", async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Bar'), roles: [role('Bar')] });
    });
  });

  describe('when the Owner saves Roles with a version older than the saved one', () => {
    beforeEach(async () => {
      const path = rolesPath({ venueId: ownVenue.id, staffMemberId: alexId });
      await app.request('PUT', path, { as: OWNER, body: { ...asRequest(['Floor'], 'Floor'), version: 1 } });
      response = await app.request('PUT', path, {
        as: OWNER,
        body: { ...asRequest(['Kitchen'], 'Kitchen'), version: 1 },
      });
    });

    it('responds with 409 and the staff_member_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_out_of_date' }]);
    });

    it('keeps the saved Roles', async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Floor'), roles: [role('Floor')] });
    });
  });

  describe('when the Owner saves Roles with the version they saw', () => {
    beforeEach(async () => {
      response = await app.request('PUT', rolesPath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { ...asRequest(['Kitchen'], 'Kitchen'), version: 1 },
      });
    });

    it('saves the Roles', async () => {
      expect(await alexAsListed()).toEqual({ usualRole: role('Kitchen'), roles: [role('Kitchen')] });
    });
  });
});
