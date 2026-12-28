import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Comparison } from '@rota-ready/shared';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { timeOfDay } from '#src/modules/opening-hours/opening-hours-data.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };

const WEDNESDAY_23_DECEMBER = '2026-12-23T12:00:00.000Z';
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'] as const;
const SCREEN_WEEK = WEEKS[3];
const OFF = { saturday: 'off', sunday: 'off' };

describe('GET /api/venues/:venueId/departments/:departmentId/comparisons/:weekStart', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };
  let kitchenRotas: { id: string; venueId: string; status: string }[];

  async function compare(as = OWNER, weekStart: string = SCREEN_WEEK) {
    const response = await app.request(
      'GET',
      `/api/venues/${venueId}/departments/${kitchen.id}/comparisons/${weekStart}`,
      { as },
    );
    return (await response.json()) as Comparison;
  }

  type AddShiftArguments = { startsAt: string; endsAt: string; staffMemberId?: string };

  function kitchenShift(week: number, { startsAt, endsAt, staffMemberId = sam.id }: AddShiftArguments) {
    const rota = kitchenRotas.at(week);
    if (!rota) {
      throw new Error(`No Kitchen Rota ${week}`);
    }
    return createShift(app.db, { rota, staffMemberId, startsAt, endsAt });
  }

  async function barShift({ startsAt, endsAt, staffMemberId = sam.id }: AddShiftArguments) {
    const rota = await createRotaFor(app.db, { venueId, weekStart: SCREEN_WEEK, departmentId: bar.id });
    return createShift(app.db, { rota, staffMemberId, startsAt, endsAt, role: 'Bartender' });
  }

  async function joSeen({ barWeek }: { barWeek: string }) {
    const jo = await createActiveStaffMember(app.db, venueId, { ...SAM, name: 'Jo Bloggs', email: null });
    await app.db.rotaRow.create({ data: { rotaId: kitchenRotas.at(2)?.id ?? '', staffMemberId: jo.id } });
    const rota = await createRotaFor(app.db, { venueId, weekStart: barWeek, departmentId: bar.id });
    await createShift(app.db, {
      rota,
      staffMemberId: jo.id,
      startsAt: `${barWeek}T18:00:00Z`,
      endsAt: `${barWeek}T23:00:00Z`,
      role: 'Bartender',
    });
    return (await compare()).staff[0];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_23_DECEMBER);
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    const venue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id,
    );
    venueId = venue.id;
    kitchen = await firstDepartmentOf(app.db, venueId);
    bar = await createDepartment(app.db, { venueId, name: 'Bar' });
    await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venueId, SAM);
    kitchenRotas = [];
    for (const weekStart of WEEKS.slice(0, 3)) {
      kitchenRotas.push(await createPublishedRotaFor(app.db, { venueId, weekStart, departmentId: kitchen.id }));
    }
    kitchenRotas.push(await createRotaFor(app.db, { venueId, weekStart: SCREEN_WEEK, departmentId: kitchen.id }));
    for (const rota of kitchenRotas) {
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
    }
  });

  afterEach(() => app.close());

  describe('when a Manager who can edit only the Kitchen compares someone who also works in the Bar', () => {
    let comparison: Comparison;

    beforeEach(async () => {
      await createManagerFor(app.db, { userId: MANAGER.id, venueId });
      await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'edit' });
      await kitchenShift(2, { startsAt: '2026-12-19T09:00:00Z', endsAt: '2026-12-19T17:00:00Z' });
      await barShift({ startsAt: '2026-12-27T18:00:00Z', endsAt: '2026-12-27T23:00:00Z' });
      await app.db.shift.updateMany({ data: { notes: 'bring keys' } });
      comparison = await compare(MANAGER);
    });

    it('is sent totals and weekend days and nothing else, so a private field added later fails here', () => {
      expect(comparison).toEqual({
        weeks: [
          { weekStart: '2026-11-30', isDraft: false },
          { weekStart: '2026-12-07', isDraft: false },
          { weekStart: '2026-12-14', isDraft: false },
          { weekStart: '2026-12-21', isDraft: true },
        ],
        staff: [
          {
            staffMemberId: sam.id,
            name: 'Sam Jones',
            workedMinutes: 13 * 60,
            lateShifts: 0,
            weekends: [OFF, OFF, { saturday: 'worked', sunday: 'off' }, { saturday: 'off', sunday: 'planned' }],
            unavailableWeeks: 0,
            unavailableDays: 0,
            firstOnRota: null,
            otherDepartments: ['Bar'],
          },
        ],
      });
    });

    it('is sent the same as the Owner', async () => {
      expect(comparison).toEqual(await compare());
    });
  });

  describe('when a Shift starts on Friday night and ends after midnight', () => {
    let row: Comparison['staff'][number] | undefined;

    beforeEach(async () => {
      await kitchenShift(2, { startsAt: '2026-12-18T20:00:00Z', endsAt: '2026-12-19T02:00:00Z' });
      row = (await compare()).staff[0];
    });

    it('counts all its hours', () => {
      expect(row?.workedMinutes).toBe(6 * 60);
    });

    it('counts it on Friday, not Saturday', () => {
      expect(row?.weekends[2]).toEqual(OFF);
    });
  });

  describe('when the Venue is in another time zone', () => {
    beforeEach(async () => {
      await app.db.venue.update({ where: { id: venueId }, data: { timeZone: 'America/New_York' } });
      await kitchenShift(2, { startsAt: '2026-12-20T03:00:00Z', endsAt: '2026-12-20T05:00:00Z' });
    });

    it('counts a Shift on the day it starts there', async () => {
      expect((await compare()).staff[0]?.weekends[2]).toEqual({ saturday: 'worked', sunday: 'off' });
    });
  });

  describe('when they asked for cover on a Shift', () => {
    beforeEach(async () => {
      const shift = await kitchenShift(2, { startsAt: '2026-12-19T09:00:00Z', endsAt: '2026-12-19T17:00:00Z' });
      const asked = new Date('2026-12-15T10:00:00Z');
      await app.db.shift.update({ where: { id: shift.id }, data: { coverAskedAt: asked, respondedAt: asked } });
    });

    it('does not count it as a day they worked', async () => {
      const row = (await compare()).staff[0];
      expect([row?.workedMinutes, row?.weekends[2]]).toEqual([0, OFF]);
    });
  });

  describe('when a Shift that needed cover has been given to someone else and not sent yet', () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venueId, { ...SAM, name: 'Jo Bloggs', email: null });
      const shift = await kitchenShift(2, {
        staffMemberId: jo.id,
        startsAt: '2026-12-19T09:00:00Z',
        endsAt: '2026-12-19T17:00:00Z',
      });
      const asked = new Date('2026-12-15T10:00:00Z');
      await app.db.shift.update({
        where: { id: shift.id },
        data: { coverAskedAt: asked, respondedAt: asked, staffMemberId: sam.id },
      });
    });

    it('counts it for the person who has it now', async () => {
      const row = (await compare()).staff.find(({ staffMemberId }) => staffMemberId === sam.id);
      expect([row?.workedMinutes, row?.weekends[2]]).toEqual([8 * 60, { saturday: 'worked', sunday: 'off' }]);
    });
  });

  describe('when a Shift that needed cover has had its time changed and not sent yet', () => {
    beforeEach(async () => {
      const shift = await kitchenShift(2, { startsAt: '2026-12-19T09:00:00Z', endsAt: '2026-12-19T17:00:00Z' });
      const asked = new Date('2026-12-15T10:00:00Z');
      await app.db.shift.update({
        where: { id: shift.id },
        data: { coverAskedAt: asked, respondedAt: asked, endsAt: new Date('2026-12-19T15:00:00Z') },
      });
    });

    it('counts its new hours', async () => {
      expect((await compare()).staff[0]?.workedMinutes).toBe(6 * 60);
    });
  });

  describe("when someone is on the Bar's Rota with no Shift in a Week before their first Kitchen one", () => {
    let row: Comparison['staff'][number] | undefined;

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venueId, { ...SAM, name: 'Jo Bloggs', email: null });
      await app.db.rotaRow.create({ data: { rotaId: kitchenRotas.at(2)?.id ?? '', staffMemberId: jo.id } });
      const barRota = await createRotaFor(app.db, { venueId, weekStart: '2026-12-07', departmentId: bar.id });
      await app.db.rotaRow.create({ data: { rotaId: barRota.id, staffMemberId: jo.id } });
      row = (await compare()).staff[0];
    });

    it('shows that Week as Off, and dates their first Rota from it', () => {
      expect([row?.weekends[1], row?.firstOnRota, row?.otherDepartments]).toEqual([OFF, '2026-12-07', []]);
    });
  });

  describe('when they were Unavailable for a whole Week and for two days of another', () => {
    let row: Comparison['staff'][number] | undefined;

    beforeEach(async () => {
      await app.db.unavailableDate.createMany({
        data: [
          { staffMemberId: sam.id, firstDate: new Date('2026-11-30'), lastDate: new Date('2026-12-06') },
          { staffMemberId: sam.id, firstDate: new Date('2026-12-12'), lastDate: new Date('2026-12-13') },
        ],
      });
      row = (await compare()).staff[0];
    });

    it('says how many Weeks and days', () => {
      expect([row?.unavailableWeeks, row?.unavailableDays]).toEqual([1, 2]);
    });

    it('marks the weekend days', () => {
      const away = { saturday: 'unavailable', sunday: 'unavailable' };
      expect(row?.weekends).toEqual([away, away, OFF, OFF]);
    });
  });

  describe('when they are Unavailable every week, all day on Saturdays and for part of Sundays', () => {
    let row: Comparison['staff'][number] | undefined;

    beforeEach(async () => {
      await app.db.unavailableEveryWeek.createMany({
        data: [
          { staffMemberId: sam.id, days: 'saturday' },
          { staffMemberId: sam.id, days: 'sunday', endsAt: timeOfDay('12:00') },
        ],
      });
      row = (await compare()).staff[0];
    });

    it('marks each Saturday Unavailable and leaves each Sunday Off', () => {
      const saturdaysAway = { saturday: 'unavailable', sunday: 'off' };
      expect(row?.weekends).toEqual([saturdaysAway, saturdaysAway, saturdaysAway, saturdaysAway]);
    });

    it('counts no Week or day in the time-off note, which is for dates', () => {
      expect([row?.unavailableWeeks, row?.unavailableDays]).toEqual([0, 0]);
    });
  });

  describe('when a past Week never had a Rota and another is still a Draft', () => {
    let comparison: Comparison;

    beforeEach(async () => {
      await app.db.rota.delete({ where: { id: kitchenRotas.at(1)?.id ?? '' } });
      await app.db.rota.update({ where: { id: kitchenRotas.at(2)?.id ?? '' }, data: { status: 'draft' } });
      comparison = await compare();
    });

    it('calls only the saved Draft and the Week on screen Drafts', () => {
      expect(comparison.weeks.map(({ isDraft }) => isDraft)).toEqual([false, false, true, true]);
    });
  });

  describe('when someone worked in the Bar before they first had a Kitchen row', () => {
    it('dates their first Rota from the first Week with a square, when that is in the Weeks shown', async () => {
      expect((await joSeen({ barWeek: '2026-12-07' }))?.firstOnRota).toBe('2026-12-07');
    });

    it('gives no first date, when they were on a Rota before the Weeks shown', async () => {
      expect((await joSeen({ barWeek: '2026-11-23' }))?.firstOnRota).toBeNull();
    });
  });

  describe('when someone joined part way through', () => {
    let row: Comparison['staff'][number] | undefined;

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venueId, { ...SAM, name: 'Jo Bloggs', email: null });
      await app.db.rotaRow.create({ data: { rotaId: kitchenRotas.at(2)?.id ?? '', staffMemberId: jo.id } });
      row = (await compare()).staff[0];
    });

    it('lists them by name', () => {
      expect(row?.name).toBe('Jo Bloggs');
    });

    it('marks the Weeks they were not on a Rota', () => {
      const none = { saturday: 'not_on_rota', sunday: 'not_on_rota' };
      expect(row?.weekends).toEqual([none, none, OFF, none]);
    });

    it('says which Week they were first on a Rota', () => {
      expect(row?.firstOnRota).toBe('2026-12-14');
    });
  });

  describe('when they have been taken off the Week on screen', () => {
    beforeEach(async () => {
      await app.db.rotaRow.deleteMany({ where: { rotaId: kitchenRotas.at(3)?.id ?? '' } });
    });

    it('keeps their row', async () => {
      expect((await compare()).staff.map(({ name }) => name)).toEqual(['Sam Jones']);
    });
  });

  describe('when they are archived', () => {
    beforeEach(async () => {
      await app.db.staffMember.update({
        where: { id: sam.id },
        data: { email: null, archivedAt: new Date(WEDNESDAY_23_DECEMBER) },
      });
    });

    it('leaves them out', async () => {
      expect((await compare()).staff).toEqual([]);
    });
  });

  describe('when the Week on screen has not been opened', () => {
    let comparison: Comparison;

    beforeEach(async () => {
      comparison = await compare(OWNER, '2026-12-28');
    });

    it('is a Draft', () => {
      expect(comparison.weeks[3]).toEqual({ weekStart: '2026-12-28', isDraft: true });
    });

    it('lists those the Week would start with', () => {
      expect(comparison.staff.map(({ weekends }) => weekends[3])).toEqual([OFF]);
    });
  });

  describe('when the Department has no Rota before the Week on screen', () => {
    beforeEach(async () => {
      await app.db.rota.deleteMany({ where: { id: { in: kitchenRotas.slice(0, 3).map(({ id }) => id) } } });
    });

    it('compares only that Week', async () => {
      expect((await compare()).weeks).toEqual([{ weekStart: SCREEN_WEEK, isDraft: true }]);
    });
  });

  describe('when the Venue has one Department again', () => {
    beforeEach(async () => {
      await barShift({ startsAt: '2026-12-22T18:00:00Z', endsAt: '2026-12-22T23:00:00Z' });
      await app.db.department.update({ where: { id: bar.id }, data: { archivedAt: new Date(WEDNESDAY_23_DECEMBER) } });
    });

    it('names no Department, though it counts the hours', async () => {
      const row = (await compare()).staff[0];
      expect([row?.workedMinutes, row?.otherDepartments]).toEqual([5 * 60, []]);
    });
  });
});
