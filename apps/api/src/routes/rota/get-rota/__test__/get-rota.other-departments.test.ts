import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
const PREVIOUS_WEEK_START = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Reid', role: 'Bartender', email: 'alex@example.com', phone: null };

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart Shifts in other Departments', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let barRota: { id: string; venueId: string };
  let sam: { id: string };

  async function rotaOf(departmentId: string) {
    const path = `/api/venues/${venue.id}/departments/${departmentId}/rotas/${WEEK_START}`;
    const response = await app.request('GET', path, { as: OWNER });
    const text = await response.text();
    return { text, body: JSON.parse(text) as { otherDepartmentShifts: unknown[] } };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-02T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const kitchenRota = await createRotaFor(app.db, {
      venueId: venue.id,
      weekStart: WEEK_START,
      departmentId: kitchen.id,
    });
    await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: sam.id,
      startsAt: '2026-11-17T11:00:00.000Z',
      endsAt: '2026-11-17T15:00:00.000Z',
    });
    barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
  });

  afterEach(() => app.close());

  describe('when Sam has no Shift in another Department', () => {
    it('sends none', async () => {
      expect((await rotaOf(kitchen.id)).body.otherDepartmentShifts).toEqual([]);
    });
  });

  describe('when Sam has two Draft Shifts in the Bar, one until close, each with a note', () => {
    let kitchenReply: Awaited<ReturnType<typeof rotaOf>>;

    beforeEach(async () => {
      await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-20T18:00:00.000Z',
        endsAt: '2026-11-20T23:30:00.000Z',
        role: 'Bartender',
        untilClose: true,
      });
      await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T17:00:00.000Z',
        endsAt: '2026-11-17T22:00:00.000Z',
        role: 'Bartender',
      });
      await app.db.shift.updateMany({ where: { departmentId: bar.id }, data: { notes: 'bring keys' } });
      kitchenReply = await rotaOf(kitchen.id);
    });

    it("sends the Kitchen Rota the Bar's name and the times, earliest first, and nothing else", () => {
      expect(kitchenReply.body.otherDepartmentShifts).toEqual([
        {
          staffMemberId: sam.id,
          department: 'Bar',
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T22:00:00.000Z',
          untilClose: false,
        },
        {
          staffMemberId: sam.id,
          department: 'Bar',
          startsAt: '2026-11-20T18:00:00.000Z',
          endsAt: '2026-11-20T23:30:00.000Z',
          untilClose: true,
        },
      ]);
    });

    it('says nothing of the Role or the note anywhere in the reply', () => {
      expect(['Bartender', 'bring keys'].filter((text) => kitchenReply.text.includes(text))).toEqual([]);
    });

    it("sends the Bar Rota the Kitchen's Shift", async () => {
      expect((await rotaOf(bar.id)).body.otherDepartmentShifts).toEqual([
        {
          staffMemberId: sam.id,
          department: 'Kitchen',
          startsAt: '2026-11-17T11:00:00.000Z',
          endsAt: '2026-11-17T15:00:00.000Z',
          untilClose: false,
        },
      ]);
    });

    describe('and they are deleted', () => {
      beforeEach(async () => {
        await app.db.shift.updateMany({
          where: { departmentId: bar.id },
          data: { deletedAt: new Date('2026-11-02T10:00:00.000Z') },
        });
      });

      it('sends none', async () => {
        expect((await rotaOf(kitchen.id)).body.otherDepartmentShifts).toEqual([]);
      });
    });
  });

  describe('when Sam has a Bar Shift only in the Week before', () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, {
        venueId: venue.id,
        weekStart: PREVIOUS_WEEK_START,
        departmentId: bar.id,
      });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-13T18:00:00.000Z',
        endsAt: '2026-11-13T22:00:00.000Z',
        role: 'Bartender',
      });
    });

    it('sends none', async () => {
      expect((await rotaOf(kitchen.id)).body.otherDepartmentShifts).toEqual([]);
    });
  });

  describe('when someone who is not on the Kitchen Rota works in the Bar', () => {
    beforeEach(async () => {
      const alex = await createActiveStaffMember(app.db, venue.id, ALEX);
      await createShift(app.db, {
        rota: barRota,
        staffMemberId: alex.id,
        startsAt: '2026-11-17T18:00:00.000Z',
        endsAt: '2026-11-17T22:00:00.000Z',
      });
    });

    it('sends the Kitchen Rota none', async () => {
      expect((await rotaOf(kitchen.id)).body.otherDepartmentShifts).toEqual([]);
    });
  });
});
