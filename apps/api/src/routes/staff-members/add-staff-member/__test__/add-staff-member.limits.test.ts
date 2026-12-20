import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRole,
  createUser,
  createVenueFor,
  moveVenueToPreview,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: '07700 900123' };

function staffMembersPath(venueId: string) {
  return `/api/venues/${venueId}/staff-members`;
}

describe('POST /api/venues/:venueId/staff-members against the Staff Member limit', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let roles: Map<string, { id: string; name: string }>;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    roles = new Map();
    for (const name of ['Bar', 'Floor', 'Kitchen']) {
      roles.set(name, await createRole(app.db, { venueId: ownVenue.id, name }));
    }
  });

  afterEach(() => app.close());

  function roleNamed(name: string) {
    const role = roles.get(name);
    if (!role) {
      throw new Error(`No Role named ${name} in the test venue`);
    }
    return role;
  }

  type AsRequestArguments = { name: string; role: string; email: string; phone: string | null };

  function asRequest({ role, ...details }: AsRequestArguments) {
    return { ...details, roleId: roleNamed(role).id };
  }

  async function createActiveStaffMembers(venueId: string, count: number) {
    for (let number = 1; number <= count; number++) {
      await createActiveStaffMember(app.db, venueId, {
        name: `Staff Member ${number}`,
        role: 'Bar',
        email: `staff-${number}@example.com`,
        phone: null,
      });
    }
  }

  describe('when the Venue has 14 active Staff Members', () => {
    beforeEach(async () => {
      await createActiveStaffMembers(ownVenue.id, 14);
    });

    describe('when the Owner adds a 15th', () => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when another request adds a 15th while the Owner adds one', () => {
      let lock: VenueLock;

      beforeEach(async () => {
        lock = await app.holdVenueLock(ownVenue.id);
        const pending = app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
        await lock.waitForBlockedRequest();
        await lock.commitAfter((tx) =>
          tx.staffMember.create({
            data: {
              name: SAM.name,
              email: SAM.email,
              phone: SAM.phone,
              venueId: ownVenue.id,
              usualRoleId: roleNamed(SAM.role).id,
            },
          }),
        );
        response = await pending;
      });

      it('refuses the Owner with 409 and the staff_member_limit_reached code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_limit_reached' }]);
      });

      it('leaves the Venue with 15 Staff Members on its list', async () => {
        const list = await app.request('GET', staffMembersPath(ownVenue.id), { as: OWNER });
        expect(await list.json()).toHaveLength(15);
      });
    });

    describe('when the Venue also has archived Staff Members', () => {
      beforeEach(async () => {
        await createArchivedStaffMember(app.db, ownVenue.id, JO);
        await createArchivedStaffMember(app.db, ownVenue.id, SAM);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('adds the 15th, because archived Staff Members do not count', () => {
        expect(response.status).toBe(201);
      });
    });
  });

  describe('when the Venue has 15 active Staff Members', () => {
    let jo: { id: string };

    beforeEach(async () => {
      await createActiveStaffMembers(ownVenue.id, 14);
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
    });

    describe('when the Owner adds a 16th', () => {
      beforeEach(async () => {
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('responds with 409', () => {
        expect(response.status).toBe(409);
      });

      it('carries the staff_member_limit_reached code', async () => {
        expect(await response.json()).toEqual({ code: 'staff_member_limit_reached' });
      });

      it('creates no Staff Member', async () => {
        expect(await app.db.staffMember.count({ where: { venueId: ownVenue.id } })).toBe(15);
      });
    });

    describe('when the Venue is on Pro and the Owner adds a 16th', () => {
      beforeEach(async () => {
        await moveVenueToPro(app.db, ownVenue.id);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('refuses the Owner with 409 and the staff_member_limit_reached code, as on Free', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_limit_reached' }]);
      });
    });

    describe('when the Venue is on Preview and the Owner adds a 16th', () => {
      beforeEach(async () => {
        await moveVenueToPreview(app.db, ownVenue.id);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('refuses the Owner with 409 and the staff_member_limit_reached code, as on Free', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_limit_reached' }]);
      });
    });

    describe('when the Owner adds back someone archived', () => {
      beforeEach(async () => {
        await createArchivedStaffMember(app.db, ownVenue.id, ALEX);
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('refuses them like anyone new, with the staff_member_limit_reached code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_limit_reached' }]);
      });
    });

    describe('when the Owner archives Jo and then adds a Staff Member', () => {
      beforeEach(async () => {
        await app.request('POST', `${staffMembersPath(ownVenue.id)}/${jo.id}/archive`, { as: OWNER });
        response = await app.request('POST', staffMembersPath(ownVenue.id), {
          as: OWNER,
          body: asRequest(ALEX),
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });
  });

  describe('when the Venue already has 20 active Staff Members', () => {
    beforeEach(async () => {
      await createActiveStaffMembers(ownVenue.id, 20);
      response = await app.request('POST', staffMembersPath(ownVenue.id), {
        as: OWNER,
        body: asRequest(ALEX),
      });
    });

    it('refuses the 21st with 409 and the staff_member_limit_reached code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_limit_reached' }]);
    });
  });
});
