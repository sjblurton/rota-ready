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
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' };
const TUESDAY_6_TO_MIDNIGHT = { startsAt: '2026-11-24T18:00:00.000Z', endsAt: '2026-11-25T00:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-25T09:00:00.000Z', endsAt: '2026-11-25T17:00:00.000Z' };

interface StaffLinkPageBody {
  showsDepartments: boolean;
  wholeRota: {
    departmentId: string;
    departmentName: string;
    departments: { id: string; name: string }[];
    weekStart: string;
  };
  shifts: { startsAt: string; department: string; role: string }[];
}

describe('GET /api/staff-links/:token across Departments', () => {
  let app: TestApp;
  let venue: { id: string };
  let bar: { id: string };
  let sam: { id: string };
  let page: StaffLinkPageBody;

  async function openStaffLink() {
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    return (await (await app.request('GET', `/api/staff-links/${token}`)).json()) as StaffLinkPageBody;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const kitchenRota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await createShift(app.db, { rota: kitchenRota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
    await createShift(app.db, { rota: kitchenRota, staffMemberId: sam.id, ...WEDNESDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe("when both Departments' Rotas are Published", () => {
    beforeEach(async () => {
      const barRota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: WEEK_START,
        departmentId: bar.id,
      });
      await createShift(app.db, { rota: barRota, staffMemberId: sam.id, ...TUESDAY_6_TO_MIDNIGHT, role: 'Bartender' });
      page = await openStaffLink();
    });

    it('lists every Shift in one time-ordered list, each with its Department and Role', () => {
      expect(page).toMatchObject({
        showsDepartments: true,
        shifts: [
          { startsAt: MONDAY_9_TO_5.startsAt, department: 'Kitchen', role: 'Chef' },
          { startsAt: TUESDAY_6_TO_MIDNIGHT.startsAt, department: 'Bar', role: 'Bartender' },
          { startsAt: WEDNESDAY_9_TO_5.startsAt, department: 'Kitchen', role: 'Chef' },
        ],
      });
    });
  });

  describe("when Bar's Rota is still a Draft", () => {
    beforeEach(async () => {
      const barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      await createShift(app.db, { rota: barRota, staffMemberId: sam.id, ...TUESDAY_6_TO_MIDNIGHT, role: 'Bartender' });
      page = await openStaffLink();
    });

    it("shows only Kitchen's Shifts", () => {
      expect(page.shifts.map(({ department }) => department)).toEqual(['Kitchen', 'Kitchen']);
    });
  });

  describe("when they work in one of the Venue's Departments", () => {
    beforeEach(async () => {
      page = await openStaffLink();
    });

    it('offers the whole Rota of that one only', () => {
      expect(page.wholeRota.departments.map(({ name }) => name)).toEqual(['Kitchen']);
    });
  });

  describe('when their usual Role is in Bar and they also work in Kitchen', () => {
    beforeEach(async () => {
      const bartender = await app.db.role.findFirstOrThrow({ where: { departmentId: bar.id } });
      await app.db.staffMember.update({
        where: { id: sam.id },
        data: { usualRoleId: bartender.id, roles: { create: { roleId: bartender.id } } },
      });
      page = await openStaffLink();
    });

    it("opens the whole Rota on Bar, at this Week's Monday", () => {
      expect(page.wholeRota).toMatchObject({ departmentId: bar.id, departmentName: 'Bar', weekStart: '2026-11-16' });
    });

    it('offers the whole Rota of both', () => {
      expect(page.wholeRota.departments.map(({ name }) => name)).toEqual(['Kitchen', 'Bar']);
    });
  });
});
