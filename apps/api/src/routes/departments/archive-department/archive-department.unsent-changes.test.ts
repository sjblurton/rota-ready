import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-11-25T10:00:00.000Z';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const FRIDAY_9_TO_5 = { startsAt: '2026-11-27T09:00:00.000Z', endsAt: '2026-11-27T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/archive when changes wait for Send Updates', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let bar: { id: string };
  let sam: { id: string };

  function archive(department: { id: string }) {
    return app.request('POST', `/api/venues/${venue.id}/departments/${department.id}/archive`, { as: OWNER });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Kitchen' });
    bar = await createDepartment(app.db, { venue, name: 'Bar' });
    sam = await createActiveStaffMember(app.db, venue, SAM);
  });

  afterEach(() => app.close());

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
      await createRole(app.db, { venue, name: 'Bartender', department: bar });
      const rota = await createPublishedRotaFor(app.db, { venue, weekStart: THIS_WEEK, department: bar });
      deleted = await createShift(app.db, { rota, staffMember: sam, ...FRIDAY_9_TO_5, role: 'Bartender' });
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
      await createRole(app.db, { venue, name: 'Bartender', department: bar });
      const rota = await createPublishedRotaFor(app.db, { venue, weekStart: THIS_WEEK, department: bar });
      moved = await createShift(app.db, { rota, staffMember: sam, ...FRIDAY_9_TO_5, role: 'Bartender' });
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

  describe('when an Until Close edit takes its locks while the Owner archives Bar', () => {
    let editor: Promise<void>;
    let archived: Response;

    beforeEach(async () => {
      await createRole(app.db, { venue, name: 'Bartender', department: bar });
      await createPublishedRotaFor(app.db, { venue, weekStart: THIS_WEEK, department: bar });
      await app.db.role.updateMany({ where: { departmentId: bar.id }, data: { archivedAt: new Date(NOW) } });
      editor = app.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM rotas WHERE department_id = ${bar.id}::uuid FOR NO KEY UPDATE`;
        await new Promise((resolve) => setTimeout(resolve, 800));
        await tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venue.id}::uuid FOR SHARE`;
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      archived = await archive(bar);
    });

    it('lets both finish, the edit holding the Rota first and then taking the Venue', async () => {
      await expect(editor).resolves.toBeUndefined();
    });

    it('archives the Department', () => {
      expect(archived.status).toBe(204);
    });
  });
});
