import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = '2026-11-25T10:00:00.000Z';
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TODAY_9_TO_5 = { startsAt: '2026-11-25T09:00:00.000Z', endsAt: '2026-11-25T17:00:00.000Z' };
const FRIDAY_9_TO_5 = { startsAt: '2026-11-27T09:00:00.000Z', endsAt: '2026-11-27T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/archive', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };

  function archivePath(ownerVenue: { id: string }, department: { id: string }) {
    return `/api/venues/${ownerVenue.id}/departments/${department.id}/archive`;
  }

  function archive(department: { id: string }) {
    return app.request('POST', archivePath(venue, department), { as: OWNER });
  }

  async function departmentNames(ownerVenue = venue, as = OWNER) {
    const list = await app.request('GET', `/api/venues/${ownerVenue.id}/departments`, { as });
    return ((await list.json()) as { name: string }[]).map(({ name }) => name);
  }

  async function barShift(times: { startsAt: string; endsAt: string }, weekStart = THIS_WEEK) {
    const rota = await createRotaFor(app.db, venue, weekStart, { department: bar });
    return createShift(app.db, rota, sam, { ...times, role: 'Bartender' });
  }

  async function archivedBartenderInBar() {
    const bartender = await createRole(app.db, venue, 'Bartender', { department: bar });
    await app.db.role.update({ where: { id: bartender.id }, data: { archivedAt: new Date(NOW) } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Kitchen' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', firstDepartment: 'Kitchen' });
    kitchen = await firstDepartmentOf(app.db, venue);
    bar = await createDepartment(app.db, venue, 'Bar');
    sam = await createActiveStaffMember(app.db, venue, SAM);
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', archivePath(venue, bar));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('POST', archivePath(venue, bar), { as: OTHER_OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps it', async () => {
      expect(await departmentNames()).toEqual(['Kitchen', 'Bar']);
    });
  });

  describe("when the Owner archives another venue's Department through their own Venue", () => {
    beforeEach(async () => {
      const otherBar = await createDepartment(app.db, otherVenue, 'Bar');
      response = await archive(otherBar);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps it', async () => {
      expect(await departmentNames(otherVenue, OTHER_OWNER)).toEqual(['Kitchen', 'Bar']);
    });
  });

  describe('when the Department id is not a UUID', () => {
    beforeEach(async () => {
      response = await archive({ id: 'bar' });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner archives Bar, whose only Shifts are in the past', () => {
    let pastShift: { id: string };

    beforeEach(async () => {
      await archivedBartenderInBar();
      pastShift = await createShift(
        app.db,
        await createPublishedRotaFor(app.db, venue, LAST_WEEK, { department: bar }),
        sam,
        { ...LAST_MONDAY_9_TO_5, role: 'Bartender' },
      );
      response = await archive(bar);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('drops it from the Departments', async () => {
      expect(await departmentNames()).toEqual(['Kitchen']);
    });

    it("keeps its past Rota readable, with last Week's Shift", async () => {
      const rota = await app.request('GET', `/api/venues/${venue.id}/departments/${bar.id}/rotas/${LAST_WEEK}`, {
        as: OWNER,
      });
      expect([rota.status, await rota.json()]).toEqual([
        200,
        expect.objectContaining({ shifts: [expect.objectContaining({ id: pastShift.id })] }),
      ]);
    });

    it('lists only Kitchen in the Week of Rotas', async () => {
      const statuses = await app.request('GET', `/api/venues/${venue.id}/rotas/${LAST_WEEK}/statuses`, { as: OWNER });
      expect(await statuses.json()).toEqual([{ departmentId: kitchen.id, status: 'draft' }]);
    });

    describe("when the Owner copies last Week into Bar's Rota for this Week", () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          `/api/venues/${venue.id}/departments/${bar.id}/rotas/${THIS_WEEK}/copy-last-week`,
          { as: OWNER },
        );
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it('adds no Shift to Bar', async () => {
        expect(await app.db.shift.count({ where: { departmentId: bar.id } })).toBe(1);
      });
    });

    describe('when the Owner archives it again', () => {
      beforeEach(async () => {
        response = await archive(bar);
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });

    describe('when the Owner archives Kitchen, now the last Department', () => {
      beforeEach(async () => {
        response = await archive(kitchen);
      });

      it('responds with 409 and the department_is_last code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'department_is_last' }]);
      });

      it('keeps it', async () => {
        expect(await departmentNames()).toEqual(['Kitchen']);
      });
    });
  });

  describe('when an Owner archives the only Department of their Venue', () => {
    beforeEach(async () => {
      const only = await firstDepartmentOf(app.db, otherVenue);
      response = await app.request('POST', archivePath(otherVenue, only), { as: OTHER_OWNER });
    });

    it('responds with 409 and the department_is_last code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'department_is_last' }]);
    });

    it('keeps it', async () => {
      expect(await departmentNames(otherVenue, OTHER_OWNER)).toEqual(['Kitchen']);
    });
  });

  describe('when Bar still has a Role that is not archived', () => {
    beforeEach(async () => {
      await createRole(app.db, venue, 'Bartender', { department: bar });
      response = await archive(bar);
    });

    it('responds with 409 and the department_has_roles code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'department_has_roles' }]);
    });

    it('keeps it', async () => {
      expect(await departmentNames()).toEqual(['Kitchen', 'Bar']);
    });
  });

  describe('when Bar has a Shift on Friday and its Roles are archived', () => {
    beforeEach(async () => {
      await archivedBartenderInBar();
      await barShift(FRIDAY_9_TO_5);
      response = await archive(bar);
    });

    it('responds with 409 and the department_has_upcoming_shifts code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'department_has_upcoming_shifts' }]);
    });

    it('keeps it', async () => {
      expect(await departmentNames()).toEqual(['Kitchen', 'Bar']);
    });
  });

  describe('when Bar has a Shift that is under way now', () => {
    beforeEach(async () => {
      await archivedBartenderInBar();
      await barShift(TODAY_9_TO_5);
      response = await archive(bar);
    });

    it('responds with 409 and the department_has_upcoming_shifts code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'department_has_upcoming_shifts' }]);
    });
  });

  describe('when Bar had a Shift on Friday that was deleted', () => {
    beforeEach(async () => {
      await archivedBartenderInBar();
      const shift = await barShift(FRIDAY_9_TO_5);
      await app.db.shift.update({ where: { id: shift.id }, data: { deletedAt: new Date(NOW) } });
      response = await archive(bar);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });
  });
  describe('when the Owner deleted a Bar Shift on a Published Rota and sent no update', () => {
    let deleted: { id: string };

    async function staffLinkPageOf(staffMember: { id: string }) {
      const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMember.id}/staff-link`, {
        as: OWNER,
      });
      const { token } = (await link.json()) as { token: string };
      const page = await app.request('GET', `/api/staff-links/${token}`);
      return (await page.json()) as { shifts: { id: string }[]; removedShifts: { id: string }[] };
    }

    beforeEach(async () => {
      await createRole(app.db, venue, 'Bartender', { department: bar });
      const rota = await createPublishedRotaFor(app.db, venue, THIS_WEEK, { department: bar });
      deleted = await createShift(app.db, rota, sam, { ...FRIDAY_9_TO_5, role: 'Bartender' });
      const rotaPath = `/api/venues/${venue.id}/departments/${bar.id}/rotas/${THIS_WEEK}/shifts`;
      await app.request('DELETE', `${rotaPath}/${deleted.id}`, { as: OWNER });
      await app.db.role.updateMany({ where: { departmentId: bar.id }, data: { archivedAt: new Date(NOW) } });
      response = await archive(bar);
    });

    it('archives the Department', () => {
      expect(response.status).toBe(204);
    });

    it('shows Sam the Shift as Removed, since Send Updates can no longer run for the Department', async () => {
      const page = await staffLinkPageOf(sam);
      expect([page.shifts, page.removedShifts.map(({ id }) => id).sort()]).toEqual([[], [deleted.id]]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when the Owner moved a Bar Shift into the past for the same person and sent no update', () => {
    let moved: { id: string };
    let barRotaPath: string;

    async function samsUpcomingShiftIds() {
      const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
        as: OWNER,
      });
      const { token } = (await link.json()) as { token: string };
      const page = await app.request('GET', `/api/staff-links/${token}`);
      return ((await page.json()) as { shifts: { id: string }[] }).shifts.map(({ id }) => id);
    }

    beforeEach(async () => {
      await createRole(app.db, venue, 'Bartender', { department: bar });
      const rota = await createPublishedRotaFor(app.db, venue, THIS_WEEK, { department: bar });
      moved = await createShift(app.db, rota, sam, { ...FRIDAY_9_TO_5, role: 'Bartender' });
      barRotaPath = `/api/venues/${venue.id}/departments/${bar.id}/rotas/${THIS_WEEK}`;
      await app.request('PATCH', `${barRotaPath}/shifts/${moved.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-24T09:00:00.000Z', endsAt: '2026-11-24T17:00:00.000Z' },
      });
      await app.db.role.updateMany({ where: { departmentId: bar.id }, data: { archivedAt: new Date(NOW) } });
    });

    it('archives the Department', async () => {
      expect((await archive(bar)).status).toBe(204);
    });

    it("takes the old upcoming Shift off Sam's Staff Link, which nobody could correct once Bar is archived", async () => {
      await archive(bar);
      expect(await samsUpcomingShiftIds()).toEqual([]);
    });

    describe('when a Send Updates for that Rota is holding its lock', () => {
      it('waits for it before settling', async () => {
        let archived = false;
        let release = () => {};
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        const holding = app.db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT 1 FROM rotas WHERE department_id = ${bar.id}::uuid FOR NO KEY UPDATE`;
          await held;
        });
        await new Promise((resolve) => setTimeout(resolve, 200));
        const archiving = archive(bar).then(() => {
          archived = true;
        });
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(archived).toBe(false);
        release();
        await holding;
        await archiving;
        expect(archived).toBe(true);
      });
    });
  });
});
