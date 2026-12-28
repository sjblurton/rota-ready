import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Comparison } from '@rota-ready/shared';
import { timeOfDay } from '#src/modules/opening-hours/opening-hours-data.js';
import {
  createActiveStaffMember,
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
const SAM = { name: 'Sam Jones', role: 'Chef', email: null, phone: null };
const MONDAY = 1;
const SATURDAY = 6;
const SUNDAY = 7;

type Period = [weekday: number, opensAt: string, closesAt: string];

describe('the late Shifts on the comparison of the last 4 Weeks', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let sam: { id: string };

  async function openAt(departmentId: string, periods: Period[]) {
    await app.db.openingPeriod.createMany({
      data: periods.map(([weekday, opensAt, closesAt]) => ({
        venueId,
        departmentId,
        weekday,
        opensAt: timeOfDay(opensAt),
        closesAt: timeOfDay(closesAt),
      })),
    });
  }

  type ShiftArguments = {
    weekStart: string;
    startsAt: string;
    endsAt: string;
    departmentId?: string;
    role?: string;
    untilClose?: boolean;
  };

  async function shift({ weekStart, departmentId = kitchen.id, ...times }: ShiftArguments) {
    const rota =
      (await app.db.rota.findFirst({ where: { departmentId, weekStart: new Date(weekStart) } })) ??
      (await createRotaFor(app.db, { venueId, weekStart, departmentId }));
    await createShift(app.db, { rota, staffMemberId: sam.id, ...times });
  }

  type CompareArguments = { weekStart: string };

  async function lateShifts({ weekStart }: CompareArguments) {
    const response = await app.request(
      'GET',
      `/api/venues/${venueId}/departments/${kitchen.id}/comparisons/${weekStart}`,
      { as: OWNER },
    );
    return ((await response.json()) as Comparison).staff[0]?.lateShifts;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { firstDepartment: 'Kitchen' })).id;
    kitchen = await firstDepartmentOf(app.db, venueId);
    sam = await createActiveStaffMember(app.db, venueId, SAM);
  });

  afterEach(() => app.close());

  describe('when the Kitchen serves lunch and dinner, closing at 22:00', () => {
    const week = { weekStart: '2026-12-14' };

    beforeEach(async () => {
      await openAt(kitchen.id, [
        [SATURDAY, '12:00', '15:00'],
        [SATURDAY, '18:00', '22:00'],
      ]);
    });

    it.each([
      { finishing: 'as dinner closes', endsAt: '2026-12-19T22:00:00Z', late: 1 },
      { finishing: 'after dinner closes', endsAt: '2026-12-19T23:00:00Z', late: 1 },
      { finishing: 'before dinner closes', endsAt: '2026-12-19T21:45:00Z', late: 0 },
      { finishing: 'after lunch closes', endsAt: '2026-12-19T16:00:00Z', late: 0 },
    ])('counts a Shift finishing $finishing as $late', async ({ endsAt, late }) => {
      await shift({ ...week, startsAt: '2026-12-19T11:00:00Z', endsAt });
      expect(await lateShifts(week)).toBe(late);
    });

    it('counts Until Close, whenever it ends', async () => {
      await shift({ ...week, startsAt: '2026-12-19T11:00:00Z', endsAt: '2026-12-19T12:00:00Z', untilClose: true });
      expect(await lateShifts(week)).toBe(1);
    });

    it('counts no Shift with an end time on a day the Kitchen is closed', async () => {
      await shift({ ...week, startsAt: '2026-12-14T11:00:00Z', endsAt: '2026-12-14T23:00:00Z' });
      expect(await lateShifts(week)).toBe(0);
    });

    it('counts Until Close on a day the Kitchen is closed', async () => {
      await shift({ ...week, startsAt: '2026-12-14T11:00:00Z', endsAt: '2026-12-14T23:00:00Z', untilClose: true });
      expect(await lateShifts(week)).toBe(1);
    });

    describe('when a Special Day closes it at 20:00', () => {
      beforeEach(async () => {
        await app.db.specialDay.create({
          data: {
            venueId,
            date: new Date('2026-12-19'),
            periods: { create: [{ opensAt: timeOfDay('12:00'), closesAt: timeOfDay('20:00') }] },
          },
        });
      });

      it('counts a Shift finishing at 20:00', async () => {
        await shift({ ...week, startsAt: '2026-12-19T11:00:00Z', endsAt: '2026-12-19T20:00:00Z' });
        expect(await lateShifts(week)).toBe(1);
      });
    });

    describe('when the Bar has since been archived, after a Special Day closed it at 20:00', () => {
      beforeEach(async () => {
        const bar = await createDepartment(app.db, { venueId, name: 'Bar' });
        await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
        await openAt(bar.id, [[SATURDAY, '12:00', '23:00']]);
        await app.db.specialDay.create({
          data: {
            venueId,
            date: new Date('2026-12-19'),
            periods: { create: [{ opensAt: timeOfDay('12:00'), closesAt: timeOfDay('23:00') }] },
            departments: {
              create: [
                {
                  departmentId: bar.id,
                  usualHours: false,
                  periods: { create: [{ opensAt: timeOfDay('12:00'), closesAt: timeOfDay('20:00') }] },
                },
              ],
            },
          },
        });
        await shift({
          ...week,
          departmentId: bar.id,
          role: 'Bartender',
          startsAt: '2026-12-19T15:00:00Z',
          endsAt: '2026-12-19T20:00:00Z',
        });
        await app.db.department.update({ where: { id: bar.id }, data: { archivedAt: new Date('2026-12-21') } });
      });

      it("still judges that Shift by the Bar's own close that day", async () => {
        await shift({ ...week, startsAt: '2026-12-19T11:00:00Z', endsAt: '2026-12-19T12:00:00Z' });
        expect(await lateShifts(week)).toBe(1);
      });
    });

    describe('when the Bar stays open to 01:00', () => {
      beforeEach(async () => {
        const bar = await createDepartment(app.db, { venueId, name: 'Bar' });
        await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
        await openAt(bar.id, [[SATURDAY, '12:00', '01:00']]);
        await shift({
          ...week,
          departmentId: bar.id,
          role: 'Bartender',
          startsAt: '2026-12-19T17:00:00Z',
          endsAt: '2026-12-19T23:00:00Z',
        });
      });

      it("judges a Bar Shift by the Bar's close", async () => {
        await shift({ ...week, startsAt: '2026-12-19T11:00:00Z', endsAt: '2026-12-19T12:00:00Z' });
        expect(await lateShifts(week)).toBe(0);
      });
    });
  });

  describe.each([
    {
      clocks: 'go back',
      weekStart: '2026-10-19',
      startsAt: '2026-10-24T17:00:00Z',
      close: '2026-10-25T02:00:00Z',
      before: '2026-10-25T01:45:00Z',
    },
    {
      clocks: 'go forward',
      weekStart: '2026-03-23',
      startsAt: '2026-03-28T18:00:00Z',
      close: '2026-03-29T01:00:00Z',
      before: '2026-03-29T00:45:00Z',
    },
  ])('when the clocks $clocks during a Saturday that closes at 02:00', ({ weekStart, startsAt, close, before }) => {
    beforeEach(async () => {
      await openAt(kitchen.id, [
        [SATURDAY, '18:00', '02:00'],
        [SUNDAY, '12:00', '22:00'],
        [MONDAY, '12:00', '22:00'],
      ]);
    });

    it('counts a Shift finishing at the close as late', async () => {
      await shift({ weekStart, startsAt, endsAt: close });
      expect(await lateShifts({ weekStart })).toBe(1);
    });

    it('counts a Shift finishing a quarter of an hour earlier as not', async () => {
      await shift({ weekStart, startsAt, endsAt: before });
      expect(await lateShifts({ weekStart })).toBe(0);
    });
  });
});
