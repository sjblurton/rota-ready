import { ROLE_LIMIT, type StaffMember } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRole, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };

type RoleName = 'Bar' | 'Floor' | 'Kitchen';

describe('PUT /api/venues/:venueId/staff-members/:staffMemberId/roles', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let roles: Record<RoleName, { id: string; name: string }>;
  let alexId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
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
