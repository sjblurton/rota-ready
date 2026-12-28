import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Comparison } from '@rota-ready/shared';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { timeOfDay } from '#src/modules/opening-hours/opening-hours-data.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };

const WEDNESDAY_23_DECEMBER = '2026-12-23T12:00:00.000Z';
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'] as const;
const SCREEN_WEEK = WEEKS[3];
const OFF = { saturday: 'off', sunday: 'off' };

describe('GET /api/venues/:venueId/departments/:departmentId/comparisons/:weekStart, weekend squares', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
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

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_23_DECEMBER);
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id;
    kitchen = await firstDepartmentOf(app.db, venueId);
    sam = await createActiveStaffMember(app.db, venueId, SAM);
    kitchenRotas = [];
    for (const weekStart of WEEKS.slice(0, 3)) {
      kitchenRotas.push(await createPublishedRotaFor(app.db, { venueId, weekStart, departmentId: kitchen.id }));
    }
    kitchenRotas.push(await createRotaFor(app.db, { venueId, weekStart: SCREEN_WEEK, departmentId: kitchen.id }));
    await app.db.rotaRow.createMany({ data: kitchenRotas.map(({ id }) => ({ rotaId: id, staffMemberId: sam.id })) });
  });

  afterEach(() => app.close());

  describe('when the Venue is in another time zone', () => {
    beforeEach(async () => {
      await app.db.venue.update({ where: { id: venueId }, data: { timeZone: 'America/New_York' } });
      await kitchenShift(2, { startsAt: '2026-12-20T03:00:00Z', endsAt: '2026-12-20T05:00:00Z' });
    });

    it('counts a Shift on the day it starts there', async () => {
      expect((await compare()).staff[0]?.weekends[2]).toEqual({ saturday: 'worked', sunday: 'off' });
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
});
