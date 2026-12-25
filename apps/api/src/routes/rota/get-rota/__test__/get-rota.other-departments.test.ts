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
const SORTS_FIRST_ID = '00000000-0000-4000-8000-000000000001';
const SORTS_LAST_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

function fourHoursFrom(startsAt: string) {
  return { startsAt, endsAt: new Date(Date.parse(startsAt) + 4 * 60 * 60 * 1000).toISOString() };
}

function staffMemberIdsOf({ otherDepartmentShifts }: { otherDepartmentShifts: unknown[] }) {
  return (otherDepartmentShifts as { staffMemberId: string }[]).map(({ staffMemberId }) => staffMemberId);
}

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

  describe('when the database holds the later of two Shifts first, by any route it can read them', () => {
    let alex: { id: string };
    let doorRota: { id: string; venueId: string };

    type AddShiftsArguments = { alexStartsAt: string; samStartsAt: string };

    async function addAlexThenSam({ alexStartsAt, samStartsAt }: AddShiftsArguments) {
      await createShift(app.db, { rota: barRota, staffMemberId: alex.id, ...fourHoursFrom(alexStartsAt) });
      await createShift(app.db, { rota: doorRota, staffMemberId: sam.id, role: 'Host', ...fourHoursFrom(samStartsAt) });
    }

    beforeEach(async () => {
      const door = await app.db.department.create({
        data: { id: SORTS_LAST_ID, venueId: venue.id, name: 'Door', nameKey: 'door' },
      });
      await createRole(app.db, { venueId: venue.id, name: 'Host', departmentId: door.id });
      doorRota = await app.db.rota.create({
        data: { id: SORTS_LAST_ID, venueId: venue.id, departmentId: door.id, weekStart: new Date(WEEK_START) },
      });
      const created = await createActiveStaffMember(app.db, venue.id, ALEX);
      alex = await app.db.staffMember.update({ where: { id: created.id }, data: { id: SORTS_FIRST_ID } });
      const kitchenRota = await app.db.rota.findFirstOrThrow({ where: { departmentId: kitchen.id } });
      await app.db.rotaRow.create({ data: { rotaId: kitchenRota.id, staffMemberId: alex.id } });
    });

    describe('and they start at different times', () => {
      beforeEach(async () => {
        await addAlexThenSam({ alexStartsAt: '2026-11-20T18:00:00.000Z', samStartsAt: '2026-11-17T18:00:00.000Z' });
      });

      it('sends the earlier start first', async () => {
        expect(staffMemberIdsOf((await rotaOf(kitchen.id)).body)).toEqual([sam.id, alex.id]);
      });
    });

    describe('and they start together, the one stored second having been made first', () => {
      beforeEach(async () => {
        await addAlexThenSam({ alexStartsAt: '2026-11-20T18:00:00.000Z', samStartsAt: '2026-11-20T18:00:00.000Z' });
        await app.db.shift.updateMany({
          where: { staffMemberId: sam.id, departmentId: SORTS_LAST_ID },
          data: { createdAt: new Date('2026-11-01T10:00:00.000Z') },
        });
      });

      it('sends the one made first first', async () => {
        expect(staffMemberIdsOf((await rotaOf(kitchen.id)).body)).toEqual([sam.id, alex.id]);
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
