import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const TWO_WEEKS_AGO = '2026-11-02';
const LAST_WEEK = '2026-11-09';
const THIS_WEEK = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Chef', email: 'jo@example.com', phone: null };
const PAT = { name: 'Pat Pour', role: 'Bartender', email: 'pat@example.com', phone: null };
const LEE = { name: 'Lee Left', role: 'Chef', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Chef', email: 'alex@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-09T09:00:00.000Z', endsAt: '2026-11-09T17:00:00.000Z' };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

interface RotaBody {
  rows: { staffMemberId: string }[];
  shifts: unknown[];
}

describe('Rota Rows of /api/venues/:venueId/departments/:departmentId/rotas/:weekStart', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let sam: { id: string };
  let jo: { id: string };

  type DepartmentWeek = { departmentId: string; weekStart: string };

  function rotaPath({ departmentId, weekStart }: DepartmentWeek) {
    return `/api/venues/${venue.id}/departments/${departmentId}/rotas/${weekStart}`;
  }

  async function rowsOf({ departmentId, weekStart }: DepartmentWeek) {
    const response = await app.request('GET', rotaPath({ departmentId, weekStart }), { as: OWNER });
    return ((await response.json()) as RotaBody).rows.map(({ staffMemberId }) => staffMemberId);
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
  });

  afterEach(() => app.close());

  describe('when the Venue also has Pat, who works only a Bar Role, and Lee, a Chef who has left', () => {
    let bar: { id: string };
    let pat: { id: string };

    beforeEach(async () => {
      bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      pat = await createActiveStaffMember(app.db, venue.id, PAT);
      await createArchivedStaffMember(app.db, venue.id, LEE);
    });

    describe("when Sam also works a second Kitchen Role and the Kitchen's first Week is opened", () => {
      beforeEach(async () => {
        const porter = await createRole(app.db, { venueId: venue.id, name: 'Porter', departmentId: kitchen.id });
        await app.db.staffMemberRole.create({ data: { staffMemberId: sam.id, roleId: porter.id } });
      });

      it('lists Sam once', async () => {
        expect((await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toSorted()).toEqual(
          [sam.id, jo.id].toSorted(),
        );
      });
    });

    describe("when the Kitchen's first Week is opened", () => {
      it("starts with everyone who works one of the Kitchen's Roles and hasn't left", async () => {
        expect((await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toSorted()).toEqual(
          [sam.id, jo.id].toSorted(),
        );
      });
    });

    describe("when the Bar's first Week is opened", () => {
      it("starts with only Pat, who works the Bar's Role", async () => {
        expect(await rowsOf({ departmentId: bar.id, weekStart: THIS_WEEK })).toEqual([pat.id]);
      });
    });
  });

  describe('when last Week lists Sam with a Shift and Jo without one', () => {
    let lastWeek: { id: string; venueId: string };

    beforeEach(async () => {
      lastWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: sam.id, ...LAST_MONDAY_9_TO_5 });
      await app.db.rotaRow.create({ data: { rotaId: lastWeek.id, staffMemberId: jo.id } });
    });

    describe('when this Week is opened for the first time', () => {
      let body: RotaBody;

      beforeEach(async () => {
        const response = await app.request('GET', rotaPath({ departmentId: kitchen.id, weekStart: THIS_WEEK }), {
          as: OWNER,
        });
        body = (await response.json()) as RotaBody;
      });

      it('starts with the same rows', () => {
        expect(body.rows.map(({ staffMemberId }) => staffMemberId).toSorted()).toEqual([sam.id, jo.id].toSorted());
      });

      it('starts with no Shifts', () => {
        expect(body.shifts).toEqual([]);
      });
    });

    describe('when Jo is archived before this Week is opened', () => {
      beforeEach(async () => {
        await app.db.staffMember.update({
          where: { id: jo.id },
          data: { archivedAt: new Date('2026-11-12T09:00:00Z'), email: null },
        });
      });

      it('leaves Jo off this Week', async () => {
        expect(await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toEqual([sam.id]);
      });
    });

    describe('when the Week before last listed Alex, and next Week is opened before this Week ever was', () => {
      beforeEach(async () => {
        const alex = await createActiveStaffMember(app.db, venue.id, ALEX);
        const twoWeeksAgo = await createRotaFor(app.db, { venueId: venue.id, weekStart: TWO_WEEKS_AGO });
        await app.db.rotaRow.create({ data: { rotaId: twoWeeksAgo.id, staffMemberId: alex.id } });
      });

      it("starts with last Week's rows, the latest Week there is", async () => {
        expect((await rowsOf({ departmentId: kitchen.id, weekStart: NEXT_WEEK })).toSorted()).toEqual(
          [sam.id, jo.id].toSorted(),
        );
      });
    });

    describe('when Jo stops working the Chef Role and a Week before last Week is opened for the first time', () => {
      beforeEach(async () => {
        await app.db.staffMemberRole.deleteMany({ where: { staffMemberId: jo.id } });
      });

      it("starts with everyone who works one of the Kitchen's Roles, as no earlier Week has rows", async () => {
        expect(await rowsOf({ departmentId: kitchen.id, weekStart: TWO_WEEKS_AGO })).toEqual([sam.id]);
      });
    });

    describe('when a new Department with no Staff Members in its Roles opens this Week', () => {
      let bar: { id: string };

      beforeEach(async () => {
        bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      });

      it('has no rows', async () => {
        expect(await rowsOf({ departmentId: bar.id, weekStart: THIS_WEEK })).toEqual([]);
      });
    });
  });

  describe('when this Week was opened before last Week listed Alex', () => {
    let alex: { id: string };

    beforeEach(async () => {
      await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK });
      alex = await createActiveStaffMember(app.db, venue.id, ALEX);
      const lastWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await app.db.rotaRow.create({ data: { rotaId: lastWeek.id, staffMemberId: alex.id } });
    });

    it("starts with last Week's rows, since opening a Week saves nothing", async () => {
      expect(await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toEqual([alex.id]);
    });
  });

  describe('when the Owner opens the Rota with Sam, adds Jo and Alex, and opens it again', () => {
    let alex: { id: string };

    beforeEach(async () => {
      await app.db.staffMemberRole.deleteMany({ where: { staffMemberId: jo.id } });
      expect(await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toEqual([sam.id]);
      alex = await createActiveStaffMember(app.db, venue.id, ALEX);
      await app.db.staffMemberRole.create({
        data: {
          staffMemberId: jo.id,
          roleId: (await app.db.staffMemberRole.findFirstOrThrow({ where: { staffMemberId: sam.id } })).roleId,
        },
      });
    });

    it('lists all three', async () => {
      expect((await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toSorted()).toEqual(
        [sam.id, jo.id, alex.id].toSorted(),
      );
    });

    describe('when the Owner changes the Week and staff are added afterwards', () => {
      beforeEach(async () => {
        await app.request('DELETE', `${rotaPath({ departmentId: kitchen.id, weekStart: THIS_WEEK })}/rows/${jo.id}`, {
          as: OWNER,
        });
        await createActiveStaffMember(app.db, venue.id, { ...SAM, name: 'Late Joiner', email: 'late@example.com' });
      });

      it('keeps the saved list', async () => {
        expect((await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toSorted()).toEqual(
          [sam.id, alex.id].toSorted(),
        );
      });
    });
  });

  describe("when the Bar's Rota is opened before anyone works a Bar Role", () => {
    let bar: { id: string };

    beforeEach(async () => {
      bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      expect(await rowsOf({ departmentId: bar.id, weekStart: THIS_WEEK })).toEqual([]);
    });

    it('lists Pat once Pat has a Bar Role', async () => {
      const pat = await createActiveStaffMember(app.db, venue.id, PAT);
      expect(await rowsOf({ departmentId: bar.id, weekStart: THIS_WEEK })).toEqual([pat.id]);
    });

    it('stores no Rota for the Bar', async () => {
      expect(await app.db.rota.count({ where: { departmentId: bar.id } })).toBe(0);
    });
  });

  describe('when last Week listed nobody and the Owner gives Sam a Shift this Week', () => {
    let shift: { id: string };

    beforeEach(async () => {
      await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      const response = await app.request(
        'POST',
        `${rotaPath({ departmentId: kitchen.id, weekStart: THIS_WEEK })}/shifts`,
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
        },
      );
      shift = (await response.json()) as { id: string };
    });

    it('lists Sam on the Rota', async () => {
      expect(await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toEqual([sam.id]);
    });

    describe('when the Owner moves the Shift to Alex', () => {
      let alex: { id: string };

      beforeEach(async () => {
        alex = await createActiveStaffMember(app.db, venue.id, ALEX);
        await app.request(
          'PATCH',
          `${rotaPath({ departmentId: kitchen.id, weekStart: THIS_WEEK })}/shifts/${shift.id}`,
          {
            as: OWNER,
            body: { staffMemberId: alex.id, ...MONDAY_9_TO_5 },
          },
        );
      });

      it('lists Alex as well, and keeps Sam', async () => {
        expect((await rowsOf({ departmentId: kitchen.id, weekStart: THIS_WEEK })).toSorted()).toEqual(
          [sam.id, alex.id].toSorted(),
        );
      });
    });
  });
});
