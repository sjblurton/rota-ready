import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Comparison } from '@rota-ready/shared';
import { timeOfDay } from '#src/modules/opening-hours/opening-hours-data.js';
import {
  createActiveStaffMember,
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

describe('the late Shifts on the comparison of the last 4 Weeks, clock changes', () => {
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
