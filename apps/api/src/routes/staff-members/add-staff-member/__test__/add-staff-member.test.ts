import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRole,
  createUser,
  createVenueFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const PAT = { name: 'Pat Quiet', role: 'Bar', email: null, phone: null };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: '07700 900123' };

function staffMembersPath(venueId: string) {
  return `/api/venues/${venueId}/staff-members`;
}

describe('/api/venues/:venueId/staff-members', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
  });

  afterEach(() => app.close());

  let roles: Map<string, { id: string; name: string }>;

  beforeEach(async () => {
    roles = new Map();
    for (const name of ['Bar', 'Floor', 'Kitchen']) {
      roles.set(name, await createRole(app.db, { venueId: ownVenue.id, name }));
    }
  });

  function roleNamed(name: string) {
    const role = roles.get(name);
    if (!role) {
      throw new Error(`No Role named ${name} in the test venue`);
    }
    return role;
  }

  type AsRequestArguments = { name: string; role: string; email: string | null; phone: string | null };

  function asRequest({ role, ...details }: AsRequestArguments) {
    return { ...details, roleId: roleNamed(role).id };
  }

  type AsResponseArguments = { name: string; role: string; email: string | null; phone: string | null };

  function asResponse({ role, ...details }: AsResponseArguments) {
    const usualRole = { id: roleNamed(role).id, name: role };
    return {
      ...details,
      usualRole,
      roles: [usualRole],
      targetHours: null,
      maximumHours: null,
      hoursVersion: 1,
      note: null,
    };
  }

  describe.each([{ method: 'POST', route: '/staff-members' }] as const)('$method $route', ({ method, route }) => {
    let ownStaffMemberId: string;
    let otherStaffMemberId: string;

    beforeEach(async () => {
      ownStaffMemberId = (await createActiveStaffMember(app.db, ownVenue.id, ALEX)).id;
      otherStaffMemberId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
    });

    type SendArguments = { venueId: string; staffMemberId: string; as?: typeof OWNER };

    function send({ venueId, staffMemberId, as }: SendArguments) {
      const path = `/api/venues/${venueId}${route.replace(':staffMemberId', () => staffMemberId)}`;
      return app.request(method, path, {
        ...(as && { as }),
        body: { ...asRequest(ALEX), name: 'Taken Over' },
      });
    }

    describe('when no token is sent', () => {
      beforeEach(async () => {
        response = await send({ venueId: ownVenue.id, staffMemberId: ownStaffMemberId });
      });

      it('responds with 401', () => {
        expect(response.status).toBe(401);
      });
    });

    describe('when a member of another venue requests it', () => {
      beforeEach(async () => {
        response = await send({ venueId: otherVenue.id, staffMemberId: otherStaffMemberId, as: OWNER });
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });

      it('carries the not_found code', async () => {
        expect(await response.json()).toEqual({ code: 'not_found' });
      });

      it("leaves the other venue's Staff Members unchanged", async () => {
        expect(
          await app.db.staffMember.findMany({
            where: { venueId: otherVenue.id },
            select: { name: true, archivedAt: true },
          }),
        ).toEqual([{ name: SAM.name, archivedAt: null }]);
      });
    });
  });

  describe('POST /api/venues/:venueId/staff-members', () => {
    describe('when the Owner adds a Staff Member with an email and a blank phone number', () => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: { name: '  Alex Smith ', roleId: roleNamed('Bar').id, email: ' Alex@Example.com ', phone: '' },
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('returns the Staff Member trimmed, with the email lowercased and no phone', async () => {
        expect(await response.json()).toEqual({ id: expect.any(String), ...asResponse(ALEX) });
      });

      it('stores the Staff Member in the venue', async () => {
        expect(
          await app.db.staffMember.findMany({
            select: { venueId: true, name: true, usualRole: { select: { name: true } }, email: true, phone: true },
          }),
        ).toEqual([
          {
            venueId: ownVenue.id,
            name: ALEX.name,
            usualRole: { name: ALEX.role },
            email: ALEX.email,
            phone: ALEX.phone,
          },
        ]);
      });

      it('gives them a Staff Link, stored as a hash and an encrypted copy', async () => {
        expect(
          await app.db.staffMember.findMany({
            select: { staffLinkTokenHash: true, staffLinkTokenCiphertext: true },
          }),
        ).toEqual([
          {
            staffLinkTokenHash: expect.stringMatching(/^[0-9a-f]{64}$/),
            staffLinkTokenCiphertext: expect.any(String),
          },
        ]);
      });
    });

    describe("when the Owner adds a Staff Member with one of the venue's Roles", () => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), { as: OWNER, body: asRequest(ALEX) });
      });

      it('makes it their usual Role and the only Role they can work', async () => {
        const [staffMember] = await app.db.staffMember.findMany({
          select: { usualRoleId: true, roles: { select: { roleId: true } } },
        });
        expect(staffMember).toEqual({ usualRoleId: roleNamed('Bar').id, roles: [{ roleId: roleNamed('Bar').id }] });
      });
    });

    describe('when the Role belongs to another venue', () => {
      beforeEach(async () => {
        const otherRole = await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: { ...asRequest(ALEX), roleId: otherRole.id },
        });
      });

      it('responds with 404 and the not_found code', async () => {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ code: 'not_found' });
      });

      it('creates no Staff Member', async () => {
        expect(await app.db.staffMember.count({ where: { venueId: ownVenue.id } })).toBe(0);
      });
    });

    describe('when the Owner adds a Staff Member with an email and a phone number', () => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(SAM),
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('returns the Staff Member with both', async () => {
        expect(await response.json()).toEqual({ id: expect.any(String), ...asResponse(SAM) });
      });
    });

    describe('when another active Staff Member in the venue already has the email', () => {
      beforeEach(async () => {
        await createActiveStaffMember(app.db, ownVenue.id, ALEX);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: { ...asRequest(SAM), email: 'ALEX@example.com' },
        });
      });

      it('responds with 409', () => {
        expect(response.status).toBe(409);
      });

      it('carries the staff_member_email_taken code', async () => {
        expect(await response.json()).toEqual({ code: 'staff_member_email_taken' });
      });

      it('creates no second Staff Member', async () => {
        expect(await app.db.staffMember.count()).toBe(1);
      });
    });

    describe('when only an archived Staff Member in the venue has the email', () => {
      beforeEach(async () => {
        await createArchivedStaffMember(app.db, ownVenue.id, ALEX);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when a Staff Member in another venue has the email', () => {
      beforeEach(async () => {
        await createActiveStaffMember(app.db, otherVenue.id, ALEX);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe.each([
      { scenario: 'no email', body: () => ({ name: PAT.name, roleId: roleNamed('Bar').id }) },
      { scenario: 'a blank email', body: () => ({ ...asRequest(PAT), email: '  ' }) },
      { scenario: 'a null email', body: () => ({ ...asRequest(PAT), email: null }) },
    ])('when the Owner adds a Staff Member with $scenario', ({ body }) => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), { as: OWNER, body: body() });
      });

      it('responds with 201 and the Staff Member without an email', async () => {
        expect([response.status, await response.json()]).toEqual([201, { id: expect.any(String), ...asResponse(PAT) }]);
      });

      it('stores a null email, not an empty string', async () => {
        expect(await app.db.staffMember.findMany({ select: { email: true } })).toEqual([{ email: null }]);
      });

      it('lets a second Staff Member with no email join them', async () => {
        const second = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: { ...asRequest(PAT), name: 'Pat Two' },
        });
        expect(second.status).toBe(201);
      });
    });

    describe.each([
      { scenario: 'a blank name', body: () => ({ ...asRequest(ALEX), name: ' ' }) },
      { scenario: 'no Role', body: () => ({ ...asRequest(ALEX), roleId: '' }) },
      { scenario: 'an invalid email', body: () => ({ ...asRequest(ALEX), email: 'alex-at-example' }) },
      { scenario: 'a phone number with letters', body: () => ({ ...asRequest(SAM), phone: 'call me' }) },
    ])('when the Owner sends $scenario', ({ body }) => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), { as: OWNER, body: body() });
      });

      it('responds with 400', () => {
        expect(response.status).toBe(400);
      });

      it('carries the invalid_request code', async () => {
        expect(await response.json()).toEqual({ code: 'invalid_request' });
      });

      it('creates no Staff Member', async () => {
        expect(await app.db.staffMember.count()).toBe(0);
      });
    });
  });
});
