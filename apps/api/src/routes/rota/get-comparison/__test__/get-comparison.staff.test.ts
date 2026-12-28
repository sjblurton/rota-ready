import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Comparison } from '@rota-ready/shared';
import {
  createActiveStaffMember,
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
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };

const WEDNESDAY_23_DECEMBER = '2026-12-23T12:00:00.000Z';
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'] as const;
const SCREEN_WEEK = WEEKS[3];
const OFF = { saturday: 'off', sunday: 'off' };

describe('GET /api/venues/:venueId/departments/:departmentId/comparisons/:weekStart, who counts', () => {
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
});
