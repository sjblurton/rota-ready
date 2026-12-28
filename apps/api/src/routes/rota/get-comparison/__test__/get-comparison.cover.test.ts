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
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };

const WEDNESDAY_23_DECEMBER = '2026-12-23T12:00:00.000Z';
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'] as const;
const SCREEN_WEEK = WEEKS[3];
const OFF = { saturday: 'off', sunday: 'off' };

describe('GET /api/venues/:venueId/departments/:departmentId/comparisons/:weekStart, cover requests', () => {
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
});
