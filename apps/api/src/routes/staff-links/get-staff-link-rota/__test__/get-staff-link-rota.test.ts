import type { StaffLinkRota } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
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
const OTHER_OWNER = { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', email: 'other@example.com' };
const NOW = '2026-12-23T10:00:00.000Z';
const WEEK_START = '2026-12-21';
const NEXT_WEEK_START = '2026-12-28';
const NEXT_MONDAY = { startsAt: '2026-12-28T09:00:00.000Z', endsAt: '2026-12-28T17:00:00.000Z' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700900001' };
const ALEX = { name: 'Alex Smith', role: 'Chef', email: 'alex@example.com', phone: '07700900002' };
const BEA = { name: 'Bea Cole', role: 'Kitchen Porter', email: 'bea@example.com', phone: '07700900003' };
const GOV_UK = {
  'england-and-wales': {
    events: [
      { title: 'Christmas Day', date: '2026-12-25' },
      { title: 'Boxing Day', date: '2026-12-28' },
    ],
  },
  scotland: { events: [] },
  'northern-ireland': { events: [] },
};
const JO = { name: 'Jo Bloggs', role: 'Bartender', email: 'jo@example.com', phone: null };
const SAMS_MONDAY = { startsAt: '2026-12-21T09:00:00.000Z', endsAt: '2026-12-21T17:00:00.000Z' };
const ALEXS_TUESDAY = { startsAt: '2026-12-22T17:00:00.000Z', endsAt: '2026-12-22T23:00:00.000Z' };
const MOVED_TUESDAY = { startsAt: '2026-12-22T12:00:00.000Z', endsAt: '2026-12-22T20:00:00.000Z' };
const UNSENT_WEDNESDAY = { startsAt: '2026-12-23T09:00:00.000Z', endsAt: '2026-12-23T17:00:00.000Z' };

describe('GET /api/staff-links/:token/departments/:departmentId/rotas/:weekStart', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };
  let alex: { id: string };
  let bea: { id: string };
  let token: string;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    bea = await createActiveStaffMember(app.db, venue.id, BEA);
    await createActiveStaffMember(app.db, venue.id, JO);
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
  });

  afterEach(() => app.close());

  describe("when the Week is Published and holds everything a colleague mustn't see", () => {
    let samsShift: { id: string };
    let alexsShift: { id: string };

    beforeEach(async () => {
      await app.db.staffMember.update({
        where: { id: alex.id },
        data: { note: 'Has a second job', targetMinutes: 1200, maximumMinutes: 2400 },
      });
      await app.db.specialDay.create({
        data: { venueId: venue.id, date: new Date('2026-12-25T00:00:00Z'), note: 'Staff party tonight' },
      });
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      samsShift = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        ...SAMS_MONDAY,
        role: 'Chef',
        untilClose: false,
      });
      alexsShift = await createShift(app.db, {
        rota,
        staffMemberId: alex.id,
        ...ALEXS_TUESDAY,
        role: 'Kitchen Porter',
        untilClose: false,
      });
      await app.db.shift.update({
        where: { id: alexsShift.id },
        data: {
          ...MOVED_TUESDAY,
          notes: 'Ask about the knives',
          response: 'declined',
          respondedAt: new Date(NOW),
          coverAskedAt: new Date(NOW),
          coverReason: 'Hospital appointment',
        },
      });
      await createShift(app.db, { rota, staffMemberId: alex.id, ...UNSENT_WEDNESDAY, notified: false });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('holds only what a colleague may see, as last sent', async () => {
      expect(await response.json()).toEqual({
        status: 'published',
        staff: [
          { id: sam.id, name: 'Sam Jones', role: 'Chef' },
          { id: alex.id, name: 'Alex Smith', role: 'Chef' },
          { id: bea.id, name: 'Bea Cole', role: 'Kitchen Porter' },
        ],
        shifts: [
          { id: samsShift.id, staffMemberId: sam.id, ...SAMS_MONDAY, untilClose: false, role: 'Chef' },
          { id: alexsShift.id, staffMemberId: alex.id, ...ALEXS_TUESDAY, untilClose: false, role: 'Kitchen Porter' },
        ],
        closedDates: ['2026-12-25'],
        bankHolidays: [{ date: '2026-12-25', title: 'Christmas Day' }],
      });
    });
  });

  describe("when a sent Shift has been moved to another person and the change isn't sent", () => {
    let shift: { id: string };

    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      shift = await createShift(app.db, { rota, staffMemberId: alex.id, ...ALEXS_TUESDAY });
      await app.db.shift.update({ where: { id: shift.id }, data: { staffMemberId: bea.id } });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('still shows it as it was last sent', async () => {
      const { shifts } = (await response.json()) as StaffLinkRota;
      expect(shifts).toEqual([
        { id: shift.id, staffMemberId: alex.id, ...ALEXS_TUESDAY, untilClose: false, role: null },
      ]);
    });
  });

  describe("when a Shift sent as ending at close has a new end time that isn't sent", () => {
    let shift: { id: string };

    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      shift = await createShift(app.db, {
        rota,
        staffMemberId: alex.id,
        ...ALEXS_TUESDAY,
        role: 'Chef',
        untilClose: true,
      });
      await app.db.shift.update({
        where: { id: shift.id },
        data: { endsAt: new Date('2026-12-22T21:00:00.000Z'), untilClose: false },
      });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('still shows it as ending at close', async () => {
      const { shifts } = (await response.json()) as StaffLinkRota;
      expect(shifts).toEqual([
        { id: shift.id, staffMemberId: alex.id, ...ALEXS_TUESDAY, untilClose: true, role: 'Chef' },
      ]);
    });
  });

  describe('when an archived colleague still holds a Role in the Department', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await createArchivedStaffMember(app.db, venue.id, { name: 'Ben Carter', role: 'Chef', phone: null });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it("doesn't list them", async () => {
      const { staff } = (await response.json()) as StaffLinkRota;
      expect(staff.map(({ name }) => name)).toEqual(['Sam Jones', 'Alex Smith', 'Bea Cole']);
    });
  });

  describe('when somebody on a sent Shift no longer holds a Role in the Department', () => {
    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await createShift(app.db, { rota, staffMemberId: bea.id, ...ALEXS_TUESDAY });
      const bartender = await app.db.role.findFirstOrThrow({ where: { departmentId: bar.id } });
      await app.db.staffMember.update({
        where: { id: bea.id },
        data: { usualRoleId: bartender.id, roles: { deleteMany: {}, create: { roleId: bartender.id } } },
      });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('still names them, with no Role', async () => {
      const { staff } = (await response.json()) as StaffLinkRota;
      expect(staff).toContainEqual({ id: bea.id, name: 'Bea Cole', role: null });
    });
  });

  describe('when somebody holds two Roles in the Department', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      const porter = await app.db.role.findFirstOrThrow({ where: { venueId: venue.id, name: 'Kitchen Porter' } });
      await app.db.staffMember.update({
        where: { id: alex.id },
        data: { usualRoleId: porter.id, roles: { create: { roleId: porter.id } } },
      });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('shows their usual one', async () => {
      const { staff } = (await response.json()) as StaffLinkRota;
      expect(staff).toContainEqual({ id: alex.id, name: 'Alex Smith', role: 'Kitchen Porter' });
    });
  });

  describe('when the Week is still a Draft', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await createShift(app.db, { rota, staffMemberId: alex.id, ...ALEXS_TUESDAY });
      await app.db.specialDay.create({ data: { venueId: venue.id, date: new Date('2026-12-25T00:00:00Z') } });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('answers with an empty Draft', async () => {
      expect(await response.json()).toEqual({
        status: 'draft',
        staff: [],
        shifts: [],
        closedDates: [],
        bankHolidays: [],
      });
    });
  });

  describe('when a later Week is Published', () => {
    let shift: { id: string };

    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK_START });
      const data = { rota, staffMemberId: sam.id, role: 'Chef', untilClose: false, ...NEXT_MONDAY };
      shift = await createShift(app.db, data);
      response = await app.request(
        'GET',
        `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${NEXT_WEEK_START}`,
      );
    });

    it('shows its Shifts', async () => {
      const { shifts } = (await response.json()) as StaffLinkRota;
      expect(shifts).toEqual([
        { id: shift.id, staffMemberId: sam.id, ...NEXT_MONDAY, untilClose: false, role: 'Chef' },
      ]);
    });
  });

  describe('when a later Week has no Rota yet', () => {
    beforeEach(async () => {
      response = await app.request(
        'GET',
        `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${NEXT_WEEK_START}`,
      );
    });

    it('answers with a Draft', async () => {
      expect(await response.json()).toMatchObject({ status: 'draft' });
    });

    it('sends no people', async () => {
      expect(await response.json()).toMatchObject({ staff: [] });
    });

    it('sends no Shifts', async () => {
      expect(await response.json()).toMatchObject({ shifts: [] });
    });
  });

  describe('when they also work in a second Department', () => {
    beforeEach(async () => {
      const bartender = await app.db.role.findFirstOrThrow({ where: { departmentId: bar.id } });
      await app.db.staffMember.update({ where: { id: sam.id }, data: { roles: { create: { roleId: bartender.id } } } });
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK_START, departmentId: bar.id });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${bar.id}/rotas/${NEXT_WEEK_START}`);
    });

    it("shows that Department's people", async () => {
      const { staff } = (await response.json()) as StaffLinkRota;
      expect(staff.map(({ name }) => name)).toEqual(['Sam Jones', 'Jo Bloggs']);
    });
  });

  describe("when they ask for a Department they don't work in", () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${bar.id}/rotas/${WEEK_START}`);
    });

    it('answers as if it did not exist', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when they ask for another Venue's Department", () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const elsewhere = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Bell', firstDepartment: 'Kitchen' });
      const theirs = await firstDepartmentOf(app.db, elsewhere.id);
      response = await app.request('GET', `/api/staff-links/${token}/departments/${theirs.id}/rotas/${WEEK_START}`);
    });

    it('answers as if it did not exist', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when they ask for a Department that does not exist', () => {
    beforeEach(async () => {
      response = await app.request(
        'GET',
        `/api/staff-links/${token}/departments/00000000-0000-4000-8000-000000000000/rotas/${WEEK_START}`,
      );
    });

    it('answers that it is not found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when they ask for a Week before this one', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-12-14' });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/2026-12-14`);
    });

    it('answers that it is not found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner has made a new Staff Link', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link/regenerate`, {
        as: OWNER,
      });
      response = await app.request('GET', `/api/staff-links/${token}/departments/${kitchen.id}/rotas/${WEEK_START}`);
    });

    it('no longer shows the Rota through the old one', () => {
      expect(response.status).toBe(404);
    });
  });
});
