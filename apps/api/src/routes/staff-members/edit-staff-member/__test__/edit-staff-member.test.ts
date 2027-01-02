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
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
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

  type AsContactArguments = { name: string; email: string; phone: string | null };

  function asContact({ name, email, phone }: AsContactArguments) {
    return { name, email, phone };
  }

  type AsResponseArguments = { name: string; role: string; email: string; phone: string | null };

  function asResponse({ role, ...details }: AsResponseArguments) {
    const usualRole = { id: roleNamed(role).id, name: role };
    return {
      ...details,
      usualRole,
      roles: [usualRole],
      targetHours: null,
      maximumHours: null,
      version: 1,
      note: null,
    };
  }

  describe.each([{ method: 'PATCH', route: '/staff-members/:staffMemberId' }] as const)(
    '$method $route',
    ({ method, route }) => {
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
          body: { ...asContact(ALEX), name: 'Taken Over' },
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
    },
  );

  describe.each([{ method: 'PATCH', route: '/staff-members/:staffMemberId' }] as const)(
    '$method $route',
    ({ method, route }) => {
      function send(staffMemberId: string) {
        const path = `/api/venues/${ownVenue.id}${route.replace(':staffMemberId', () => staffMemberId)}`;
        return app.request(method, path, { as: OWNER, body: asContact(ALEX) });
      }

      describe("when the Owner sends another venue's Staff Member ID through their own venue's URL", () => {
        let otherStaffMemberId: string;

        beforeEach(async () => {
          otherStaffMemberId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
          response = await send(otherStaffMemberId);
        });

        it('responds with 404', () => {
          expect(response.status).toBe(404);
        });

        it('carries the not_found code', async () => {
          expect(await response.json()).toEqual({ code: 'not_found' });
        });

        it('leaves that Staff Member unchanged', async () => {
          expect(
            await app.db.staffMember.findUnique({
              where: { id: otherStaffMemberId },
              select: { name: true, email: true, archivedAt: true },
            }),
          ).toEqual({ name: SAM.name, email: SAM.email, archivedAt: null });
        });
      });

      describe('when the Staff Member does not exist', () => {
        beforeEach(async () => {
          response = await send(randomUUID());
        });

        it('responds with 404', () => {
          expect(response.status).toBe(404);
        });
      });

      describe('when the Staff Member ID is not a UUID', () => {
        beforeEach(async () => {
          response = await send('not-a-uuid');
        });

        it('responds with 404', () => {
          expect(response.status).toBe(404);
        });
      });

      describe('when the Staff Member is archived', () => {
        beforeEach(async () => {
          const archived = await createArchivedStaffMember(app.db, ownVenue.id, ALEX);
          response = await send(archived.id);
        });

        it('responds with 404', () => {
          expect(response.status).toBe(404);
        });
      });
    },
  );

  describe('PATCH /api/venues/:venueId/staff-members/:staffMemberId', () => {
    let staffMemberId: string;

    beforeEach(async () => {
      staffMemberId = (await createActiveStaffMember(app.db, ownVenue.id, ALEX)).id;
    });

    describe('when the Owner changes the name and adds a phone number', () => {
      const edited = { ...ALEX, name: 'Alex Brown', phone: '+44 7700 900456' };

      beforeEach(async () => {
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: asContact(edited),
        });
      });

      it('responds with 200', () => {
        expect(response.status).toBe(200);
      });

      it('returns the edited Staff Member', async () => {
        expect(await response.json()).toEqual({ id: staffMemberId, ...asResponse(edited), version: 2 });
      });

      it('keeps the changes', async () => {
        const list = await app.request('GET', staffMembersPath(ownVenue.id), { as: OWNER });
        expect(await list.json()).toEqual([{ id: staffMemberId, ...asResponse(edited), version: 2 }]);
      });
    });

    describe('when the Staff Member works two Roles and the Owner edits their details', () => {
      beforeEach(async () => {
        await app.db.staffMemberRole.create({ data: { staffMemberId, roleId: roleNamed('Floor').id } });
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact({ ...ALEX, name: 'Alex Brown' }), roleId: roleNamed('Kitchen').id },
        });
      });

      it('keeps their usual Role and both Roles they can work', async () => {
        expect(await response.json()).toMatchObject({
          name: 'Alex Brown',
          usualRole: { id: roleNamed('Bar').id, name: 'Bar' },
          roles: [
            { id: roleNamed('Bar').id, name: 'Bar' },
            { id: roleNamed('Floor').id, name: 'Floor' },
          ],
        });
      });
    });

    describe("when the Owner changes the email to another active Staff Member's", () => {
      beforeEach(async () => {
        await createActiveStaffMember(app.db, ownVenue.id, SAM);
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), email: SAM.email },
        });
      });

      it('responds with 409', () => {
        expect(response.status).toBe(409);
      });

      it('carries the staff_member_email_taken code', async () => {
        expect(await response.json()).toEqual({ code: 'staff_member_email_taken' });
      });

      it('keeps the old email', async () => {
        expect(
          await app.db.staffMember.findUnique({
            where: { id: staffMemberId },
            select: { email: true },
          }),
        ).toEqual({ email: ALEX.email });
      });
    });

    describe('when another tab gives Sam the same new email while the Owner waits', () => {
      const NEW_EMAIL = 'jo@example.com';
      let lock: VenueLock;
      let samId: string;

      beforeEach(async () => {
        samId = (await createActiveStaffMember(app.db, ownVenue.id, SAM)).id;
        lock = await app.holdVenueLock(ownVenue.id);
        const pending = app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), email: NEW_EMAIL },
        });
        await lock.waitForBlockedRequest();
        await lock.commitAfter((tx) => tx.staffMember.update({ where: { id: samId }, data: { email: NEW_EMAIL } }));
        response = await pending;
      });

      it('refuses the Owner with 409 and the staff_member_email_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_email_taken' }]);
      });

      it('keeps the old email', async () => {
        expect(await app.db.staffMember.findUnique({ where: { id: staffMemberId }, select: { email: true } })).toEqual({
          email: ALEX.email,
        });
      });
    });

    describe('when the Owner changes only the case of the email', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), email: 'Alex@Example.com' },
        });
      });

      it('responds with 200', () => {
        expect(response.status).toBe(200);
      });

      it('keeps the email lowercased', async () => {
        expect(await response.json()).toMatchObject({ email: ALEX.email });
      });
    });

    describe('when the Owner sends an invalid email', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), email: 'alex-at-example' },
        });
      });

      it('responds with 400', () => {
        expect(response.status).toBe(400);
      });

      it('keeps the old email', async () => {
        expect(
          await app.db.staffMember.findUnique({
            where: { id: staffMemberId },
            select: { email: true },
          }),
        ).toEqual({ email: ALEX.email });
      });
    });

    describe('when the Owner saves details with a version older than the saved one', () => {
      beforeEach(async () => {
        const path = `${staffMembersPath(ownVenue.id)}/${staffMemberId}`;
        const theirs = { ...asContact(ALEX), name: 'Alex Theirs', version: 1 };
        await app.request('PATCH', path, { as: OWNER, body: theirs });
        response = await app.request('PATCH', path, { as: OWNER, body: { ...asContact(ALEX), version: 1 } });
      });

      it('responds with 409 and the staff_member_out_of_date code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_out_of_date' }]);
      });

      it('keeps the saved name', async () => {
        const list = await app.request('GET', staffMembersPath(ownVenue.id), { as: OWNER });
        expect(await list.json()).toMatchObject([{ name: 'Alex Theirs' }]);
      });
    });

    describe('when the Owner saves details with the version they saw', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), name: 'Alex Brown', version: 1 },
        });
      });

      it('saves the name', async () => {
        expect(await response.json()).toMatchObject({ name: 'Alex Brown' });
      });
    });

    describe('when the Owner removes the email', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${staffMemberId}`, {
          as: OWNER,
          body: { ...asContact(ALEX), email: '' },
        });
      });

      it('responds with 200 and no email', async () => {
        expect([response.status, await response.json()]).toEqual([200, expect.objectContaining({ email: null })]);
      });

      it('stores a null email, not an empty string', async () => {
        expect(await app.db.staffMember.findUnique({ where: { id: staffMemberId }, select: { email: true } })).toEqual({
          email: null,
        });
      });

      it('lets a second Staff Member lose their email too', async () => {
        const jo = await createActiveStaffMember(app.db, ownVenue.id, SAM);
        const second = await app.request('PATCH', `${staffMembersPath(ownVenue.id)}/${jo.id}`, {
          as: OWNER,
          body: { name: SAM.name, email: '', phone: null },
        });
        expect(second.status).toBe(200);
      });
    });
  });
});
