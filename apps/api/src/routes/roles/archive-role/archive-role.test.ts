import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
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
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const LEFT = { name: 'Lee Gone', role: 'Barista', phone: null };
const PAST_WEEK = '2025-12-29';

describe('POST /api/venues/:venueId/roles/:roleId/archive', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let bar: { id: string };
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  type ArchivePathArguments = { venueId: string; roleId: string };

  function archivePath({ venueId, roleId }: ArchivePathArguments) {
    return `/api/venues/${venueId}/roles/${roleId}/archive`;
  }

  async function roleNamesListedIn(venueId: string, as = OWNER) {
    const roles = await app.request('GET', `/api/venues/${venueId}/roles`, { as });
    return ((await roles.json()) as { name: string }[]).map(({ name }) => name);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: bar.id }));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('POST', archivePath({ venueId: otherVenue.id, roleId: floor.id }), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Role listed", async () => {
      expect(await roleNamesListedIn(otherVenue.id, OTHER_OWNER)).toEqual(['Floor']);
    });
  });

  describe("when the Owner archives another venue's Role through their own venue", () => {
    let floor: { id: string };

    beforeEach(async () => {
      floor = await createRole(app.db, { venueId: otherVenue.id, name: 'Floor' });
      response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: floor.id }), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Role id is not a uuid', () => {
    beforeEach(async () => {
      response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: 'bar' }), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Role is a Staff Member's usual Role", () => {
    beforeEach(async () => {
      const kitchen = await app.db.role.findFirstOrThrow({ where: { venueId: ownVenue.id, name: 'Kitchen' } });
      response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: kitchen.id }), { as: OWNER });
    });

    it('responds with 409 and the role_is_usual_role code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'role_is_usual_role' }]);
    });

    it('keeps the Role listed', async () => {
      expect(await roleNamesListedIn(ownVenue.id)).toEqual(['Bar', 'Kitchen']);
    });
  });

  describe('when the Role is the usual Role only of an archived Staff Member', () => {
    beforeEach(async () => {
      await createArchivedStaffMember(app.db, ownVenue.id, LEFT);
      const barista = await app.db.role.findFirstOrThrow({ where: { venueId: ownVenue.id, name: 'Barista' } });
      response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: barista.id }), { as: OWNER });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('takes the Role off the list', async () => {
      expect(await roleNamesListedIn(ownVenue.id)).toEqual(['Bar', 'Kitchen']);
    });
  });

  describe("when the Role is nobody's usual Role, is on a past Shift and Sam can work it", () => {
    beforeEach(async () => {
      await app.db.staffMemberRole.create({ data: { staffMemberId: sam.id, roleId: bar.id } });
      const pastRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: PAST_WEEK });
      await createShift(app.db, {
        rota: pastRota,
        staffMemberId: sam.id,
        startsAt: '2025-12-30T17:00:00.000Z',
        endsAt: '2025-12-30T23:00:00.000Z',
        role: 'Bar',
      });
    });

    describe('when the Owner archives it', () => {
      beforeEach(async () => {
        response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: bar.id }), { as: OWNER });
      });

      it('responds with 204', () => {
        expect(response.status).toBe(204);
      });

      it('takes the Role off the list', async () => {
        expect(await roleNamesListedIn(ownVenue.id)).toEqual(['Kitchen']);
      });

      it('keeps the Role on the past Shift', async () => {
        const rota = await app.request('GET', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${PAST_WEEK}`, {
          as: OWNER,
        });
        const { shifts } = (await rota.json()) as { shifts: { roleId: string; role: string }[] };
        expect(shifts.map(({ roleId, role }) => ({ roleId, role }))).toEqual([{ roleId: bar.id, role: 'Bar' }]);
      });

      it('takes the Role off the Roles Sam can work', async () => {
        const rows = await app.db.staffMemberRole.findMany({
          where: { staffMemberId: sam.id },
          include: { role: true },
        });
        expect(rows.map(({ role }) => role.name)).toEqual(['Kitchen']);
      });

      describe('when the Owner archives it again', () => {
        beforeEach(async () => {
          response = await app.request('POST', archivePath({ venueId: ownVenue.id, roleId: bar.id }), { as: OWNER });
        });

        it('responds with 404 and the not_found code', async () => {
          expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
        });
      });

      describe('when the Owner renames it', () => {
        beforeEach(async () => {
          response = await app.request('PATCH', `/api/venues/${ownVenue.id}/roles/${bar.id}`, {
            as: OWNER,
            body: { name: 'Bar staff' },
          });
        });

        it('responds with 404 and the not_found code', async () => {
          expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
        });
      });

      describe('when the Owner merges another Role into it', () => {
        let floor: { id: string };

        beforeEach(async () => {
          floor = await createRole(app.db, { venueId: ownVenue.id, name: 'Floor' });
          response = await app.request('POST', `/api/venues/${ownVenue.id}/roles/${floor.id}/merge`, {
            as: OWNER,
            body: { intoRoleId: bar.id },
          });
        });

        it('responds with 404 and the not_found code', async () => {
          expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
        });

        it('keeps the other Role listed', async () => {
          expect(await roleNamesListedIn(ownVenue.id)).toEqual(['Floor', 'Kitchen']);
        });
      });
    });

    describe("when another request makes it Sam's usual Role while the Owner archives it", () => {
      let lock: VenueLock;

      beforeEach(async () => {
        lock = await app.holdVenueLock(ownVenue.id);
        const pending = app.request('POST', archivePath({ venueId: ownVenue.id, roleId: bar.id }), { as: OWNER });
        await lock.waitForBlockedRequest();
        await lock.commitAfter((tx) => tx.staffMember.update({ where: { id: sam.id }, data: { usualRoleId: bar.id } }));
        response = await pending;
      });

      it('refuses the Owner with 409 and the role_is_usual_role code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'role_is_usual_role' }]);
      });
    });

    describe("when the Owner makes it Sam's usual Role while another request archives it", () => {
      let lock: VenueLock;

      beforeEach(async () => {
        lock = await app.holdVenueLock(ownVenue.id);
        const pending = app.request('PUT', `/api/venues/${ownVenue.id}/staff-members/${sam.id}/roles`, {
          as: OWNER,
          body: { roleIds: [sam.usualRoleId, bar.id], usualRoleId: bar.id },
        });
        await lock.waitForBlockedRequest();
        await lock.commitAfter((tx) =>
          tx.role.update({ where: { id: bar.id }, data: { archivedAt: new Date('2026-01-05T11:00:00.000Z') } }),
        );
        response = await pending;
      });

      it('refuses the Owner with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it("keeps Kitchen as Sam's usual Role", async () => {
        const staff = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members`, { as: OWNER });
        expect(
          ((await staff.json()) as { usualRole: { name: string } }[]).map(({ usualRole }) => usualRole.name),
        ).toEqual(['Kitchen']);
      });
    });
  });
});
