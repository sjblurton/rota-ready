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

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_23_DECEMBER);
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id;
    kitchen = await firstDepartmentOf(app.db, venueId);
    bar = await createDepartment(app.db, { venueId, name: 'Bar' });
    await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venueId, SAM);
    kitchenRotas = [];
    for (const weekStart of WEEKS.slice(0, 3)) {
      kitchenRotas.push(await createPublishedRotaFor(app.db, { venueId, weekStart, departmentId: kitchen.id }));
    }
    kitchenRotas.push(await createRotaFor(app.db, { venueId, weekStart: SCREEN_WEEK, departmentId: kitchen.id }));
    await app.db.rotaRow.createMany({ data: kitchenRotas.map(({ id }) => ({ rotaId: id, staffMemberId: sam.id })) });
  });

  afterEach(() => app.close());

  describe('when a Manager who can edit only the Kitchen compares someone who also works in the Bar', () => {
    let comparison: Comparison;

    beforeEach(async () => {
      await createUser(app.db, MANAGER);
      await moveVenueToPro(app.db, venueId);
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
