import { weekDays } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const MONDAY = 1;
const THIS_WEEK = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const THIS_MONDAY = '2026-11-16';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const KITCHEN_CLOSE_PLUS_30 = '2026-11-16T22:30:00.000Z';
const BAR_CLOSE_PLUS_60 = '2026-11-17T02:00:00.000Z';

interface RotaShift {
  id: string;
  endsAt: string;
  untilClose: boolean;
  noCloseTime: boolean;
}

interface Rota {
  shifts: RotaShift[];
  closedDates: string[];
}

describe('Until Close Shifts in a Venue whose Departments close at different times', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let bartender: { id: string };
  let sam: { id: string };
  let alex: { id: string };
  let samsShift: { id: string };
  let alexsShift: { id: string };

  function departmentPath(departmentId: string) {
    return `/api/venues/${venue.id}/departments/${departmentId}`;
  }

  type DepartmentWeek = { departmentId: string; weekStart?: string };

  function rotaPath({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return `${departmentPath(departmentId)}/rotas/${weekStart}`;
  }

  async function rotaOf({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return (await (await app.request('GET', rotaPath({ departmentId, weekStart }), { as: OWNER })).json()) as Rota;
  }

  type EndOfArguments = { departmentId: string; shiftId: string };

  async function endOf({ departmentId, shiftId }: EndOfArguments) {
    return (await rotaOf({ departmentId })).shifts.find(({ id }) => id === shiftId)?.endsAt;
  }

  async function addUntilCloseShift(throughId: string, body: object) {
    response = await app.request('POST', `${rotaPath({ departmentId: throughId })}/shifts`, {
      as: OWNER,
      body: { startsAt: THIS_MONDAY_18_00, untilClose: true, ...body },
    });
    return (await response.json()) as RotaShift;
  }

  type SetMondayHoursArguments = { departmentId: string; closesAt: string };

  function setMondayHours({ departmentId, closesAt }: SetMondayHoursArguments) {
    return app.request('PUT', `${departmentPath(departmentId)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt }] },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-10T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
      closeDownMinutes: 30,
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar', closeDownMinutes: 60 });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    await setMondayHours({ departmentId: kitchen.id, closesAt: '22:00' });
    await setMondayHours({ departmentId: bar.id, closesAt: '01:00' });
  });

  afterEach(() => app.close());

  describe('when the Owner adds an 18:00–close Shift in each Department from the Kitchen Rota', () => {
    beforeEach(async () => {
      samsShift = await addUntilCloseShift(kitchen.id, { staffMemberId: sam.id });
      alexsShift = await addUntilCloseShift(kitchen.id, { staffMemberId: alex.id, roleId: bartender.id });
    });

    it("ends each at its own Department's close plus its Close-down Time", async () => {
      expect([
        await endOf({ departmentId: kitchen.id, shiftId: samsShift.id }),
        await endOf({ departmentId: bar.id, shiftId: alexsShift.id }),
      ]).toEqual([KITCHEN_CLOSE_PLUS_30, BAR_CLOSE_PLUS_60]);
    });

    describe("when the Owner changes the Bar's Monday to close at midnight", () => {
      beforeEach(async () => {
        await setMondayHours({ departmentId: bar.id, closesAt: '00:00' });
      });

      it('moves only the Bar Shift', async () => {
        expect([
          await endOf({ departmentId: kitchen.id, shiftId: samsShift.id }),
          await endOf({ departmentId: bar.id, shiftId: alexsShift.id }),
        ]).toEqual([KITCHEN_CLOSE_PLUS_30, '2026-11-17T01:00:00.000Z']);
      });
    });

    describe("when the Owner changes the Bar's Close-down Time to 15 minutes", () => {
      beforeEach(async () => {
        await app.request('PATCH', departmentPath(bar.id), { as: OWNER, body: { closeDownMinutes: 15 } });
      });

      it('moves only the Bar Shift', async () => {
        expect([
          await endOf({ departmentId: kitchen.id, shiftId: samsShift.id }),
          await endOf({ departmentId: bar.id, shiftId: alexsShift.id }),
        ]).toEqual([KITCHEN_CLOSE_PLUS_30, '2026-11-17T01:15:00.000Z']);
      });
    });

    describe("when the Owner changes the Kitchen's Monday to close at 21:00", () => {
      beforeEach(async () => {
        await setMondayHours({ departmentId: kitchen.id, closesAt: '21:00' });
      });

      it('moves only the Kitchen Shift', async () => {
        expect([
          await endOf({ departmentId: kitchen.id, shiftId: samsShift.id }),
          await endOf({ departmentId: bar.id, shiftId: alexsShift.id }),
        ]).toEqual(['2026-11-16T21:30:00.000Z', BAR_CLOSE_PLUS_60]);
      });
    });

    describe('when the Owner gives Monday a Venue-wide Special Day that closes at 21:00', () => {
      beforeEach(async () => {
        await app.request('POST', `/api/venues/${venue.id}/special-days`, {
          as: OWNER,
          body: { date: THIS_MONDAY, note: null, periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
        });
      });

      it("ends each Shift at 21:00 plus its own Department's Close-down Time", async () => {
        expect([
          await endOf({ departmentId: kitchen.id, shiftId: samsShift.id }),
          await endOf({ departmentId: bar.id, shiftId: alexsShift.id }),
        ]).toEqual(['2026-11-16T21:30:00.000Z', '2026-11-16T22:00:00.000Z']);
      });
    });

    describe('when the Owner closes the whole Venue on Monday with a Special Day', () => {
      beforeEach(async () => {
        await app.request('POST', `/api/venues/${venue.id}/special-days`, {
          as: OWNER,
          body: { date: THIS_MONDAY, note: 'Closed for repairs', periods: [] },
        });
      });

      it('marks Monday closed on every Department’s Rota, as well as the days with no Opening Hours', async () => {
        expect([
          (await rotaOf({ departmentId: kitchen.id })).closedDates,
          (await rotaOf({ departmentId: bar.id })).closedDates,
        ]).toEqual([weekDays(THIS_MONDAY), weekDays(THIS_MONDAY)]);
      });

      it('marks both Shifts as having no close time', async () => {
        expect([
          (await rotaOf({ departmentId: kitchen.id })).shifts,
          (await rotaOf({ departmentId: bar.id })).shifts,
        ]).toEqual([
          [expect.objectContaining({ id: samsShift.id, noCloseTime: true })],
          [expect.objectContaining({ id: alexsShift.id, noCloseTime: true })],
        ]);
      });
    });

    describe("when the Owner copies last Week into the Bar's next Week", () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          `${rotaPath({ departmentId: bar.id, weekStart: NEXT_WEEK })}/copy-last-week`,
          { as: OWNER },
        );
      });

      it("ends the copy at next Monday's Bar close plus its Close-down Time", async () => {
        expect((await rotaOf({ departmentId: bar.id, weekStart: NEXT_WEEK })).shifts).toEqual([
          expect.objectContaining({ untilClose: true, endsAt: '2026-11-24T02:00:00.000Z' }),
        ]);
      });
    });
  });

  describe('when the Owner makes a fixed Bar Shift Until Close', () => {
    beforeEach(async () => {
      response = await app.request('POST', `${rotaPath({ departmentId: bar.id })}/shifts`, {
        as: OWNER,
        body: { staffMemberId: alex.id, startsAt: THIS_MONDAY_18_00, endsAt: '2026-11-16T23:00:00.000Z' },
      });
      alexsShift = (await response.json()) as RotaShift;
      response = await app.request('PATCH', `${rotaPath({ departmentId: bar.id })}/shifts/${alexsShift.id}`, {
        as: OWNER,
        body: { staffMemberId: alex.id, startsAt: THIS_MONDAY_18_00, untilClose: true },
      });
    });

    it("ends it at the Bar's close plus the Bar's Close-down Time", async () => {
      expect([response.status, await endOf({ departmentId: bar.id, shiftId: alexsShift.id })]).toEqual([
        200,
        BAR_CLOSE_PLUS_60,
      ]);
    });
  });
});
