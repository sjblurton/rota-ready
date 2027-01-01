import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';

interface Person {
  name: string;
  reasons: unknown[];
}

describe("GET …/rotas/:weekStart/shift-need-shortfalls, each person's reasons", () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;
  let people: Person[];

  type AddStaffArguments = { name: string; role?: string };

  function addStaff({ name, role = 'Chef' }: AddStaffArguments) {
    return createActiveStaffMember(app.db, venue.id, { name, role, email: null, phone: null });
  }

  type AddShiftNeedArguments = { roleName?: string; startTime: string; endTime: string | null };

  async function addShiftNeed({ roleName = 'Chef', startTime, endTime }: AddShiftNeedArguments) {
    const { id } = await createShiftNeed(app.db, { venueId: venue.id, roleName });
    await app.db.shiftNeed.update({
      where: { id },
      data: {
        weekday: 2,
        startsAt: new Date(`1970-01-01T${startTime}:00Z`),
        endsAt: endTime === null ? null : new Date(`1970-01-01T${endTime}:00Z`),
      },
    });
  }

  async function shortfalls() {
    const response = await app.request('GET', `${path}/rotas/${NEXT_WEEK}/shift-need-shortfalls`, { as: OWNER });
    const [shortfall] = (await response.json()) as { people: Person[] }[];
    people = shortfall?.people ?? [];
  }

  const reasonsOf = (name: string) => people.find((person) => person.name === name)?.reasons;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    path = await firstDepartmentPath(app.db, venue.id);
    await createRole(app.db, { venueId: venue.id, name: 'Chef' });
  });

  afterEach(() => app.close());

  describe('when the Shift would take somebody past their Maximum Hours', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00' });
      const ellie = await addStaff({ name: 'Ellie' });
      await app.db.staffMember.update({ where: { id: ellie.id }, data: { maximumMinutes: 360 } });
      await shortfalls();
    });

    it('says how far over', () => {
      expect(reasonsOf('Ellie')).toEqual([{ code: 'over_maximum_hours', minutes: 120 }]);
    });
  });

  describe('when somebody already works then in another Department', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00' });
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      const priya = await addStaff({ name: 'Priya' });
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: bar.id });
      await createShift(app.db, {
        rota,
        staffMemberId: priya.id,
        role: 'Bartender',
        startsAt: '2026-01-13T12:00:00.000Z',
        endsAt: '2026-01-13T20:00:00.000Z',
      });
      await shortfalls();
    });

    it('names that Department', () => {
      expect(reasonsOf('Priya')).toEqual([{ code: 'overlaps', department: 'Bar' }]);
    });
  });

  describe('when somebody finished late the night before', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00' });
      const sam = await addStaff({ name: 'Sam' });
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        role: 'Chef',
        startsAt: '2026-01-12T15:00:00.000Z',
        endsAt: '2026-01-12T23:00:00.000Z',
      });
      await shortfalls();
    });

    it('says how little rest it would leave', () => {
      expect(reasonsOf('Sam')).toEqual([{ code: 'daily_rest', minutes: 600 }]);
    });
  });

  describe('when an Until Close Shift Need falls on a day with no closing time', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '18:00', endTime: null });
      await addStaff({ name: 'Sam' });
      await shortfalls();
    });

    it('says there is no close time, as the server would refuse the Shift', () => {
      expect(reasonsOf('Sam')).toEqual([{ code: 'no_close' }]);
    });
  });

  describe('when some who have the Role are free and some are not', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00' });
      const ann = await addStaff({ name: 'Ann' });
      await app.db.staffMember.update({ where: { id: ann.id }, data: { maximumMinutes: 0 } });
      await addStaff({ name: 'Zed' });
      await createRole(app.db, { venueId: venue.id, name: 'Porter' });
      await addStaff({ name: 'Kim', role: 'Porter' });
      await createArchivedStaffMember(app.db, venue.id, { name: 'Lou', role: 'Chef', phone: null });
      await shortfalls();
    });

    it('lists only the active Staff Members with the Role', () => {
      expect(people.map(({ name }) => name).toSorted((a, b) => a.localeCompare(b))).toEqual(['Ann', 'Zed']);
    });

    it('lists the free ones first', () => {
      expect(people[0]?.name).toBe('Zed');
    });

    it('gives a free person no reasons', () => {
      expect(reasonsOf('Zed')).toEqual([]);
    });
  });

  describe('when Shift Needs for two Roles are short', () => {
    let namesByRole: (string | undefined)[][];

    beforeEach(async () => {
      await createRole(app.db, { venueId: venue.id, name: 'Porter' });
      await addShiftNeed({ roleName: 'Chef', startTime: '09:00', endTime: '17:00' });
      await addShiftNeed({ roleName: 'Porter', startTime: '09:00', endTime: '17:00' });
      await addStaff({ name: 'Ann' });
      await addStaff({ name: 'Kim', role: 'Porter' });
      const response = await app.request('GET', `${path}/rotas/${NEXT_WEEK}/shift-need-shortfalls`, { as: OWNER });
      const listed = (await response.json()) as { role: string; people: Person[] }[];
      namesByRole = listed.map(({ role, people: candidates }) => [role, ...candidates.map(({ name }) => name)]);
    });

    it('lists under each the people who have its Role', () => {
      expect(namesByRole.toSorted((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual([
        ['Chef', 'Ann'],
        ['Porter', 'Kim'],
      ]);
    });
  });

  describe('when a draft would not give somebody the sixth day it takes', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00' });
      const alex = await addStaff({ name: 'Alex' });
      await addStaff({ name: 'Zoe' });
      const worked = [
        { weekStart: '2026-01-05', dates: ['05', '06', '07', '08', '09', '10'] },
        { weekStart: NEXT_WEEK, dates: ['12', '14', '15', '16', '17'] },
      ];
      for (const { weekStart, dates } of worked) {
        const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
        for (const date of dates) {
          await createShift(app.db, {
            rota,
            staffMemberId: alex.id,
            startsAt: `2026-01-${date}T09:00:00.000Z`,
            endsAt: `2026-01-${date}T12:00:00.000Z`,
          });
        }
      }
      await shortfalls();
    });

    it('says why', () => {
      expect(reasonsOf('Alex')).toEqual([{ code: 'sixth_day' }]);
    });

    it('lists the person with nothing against them first', () => {
      expect(people.map(({ name }) => name)).toEqual(['Zoe', 'Alex']);
    });
  });
});
