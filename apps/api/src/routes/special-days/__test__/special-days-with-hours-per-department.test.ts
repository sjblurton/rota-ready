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
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const THIS_WEEK = '2026-11-16';
const THIS_MONDAY = '2026-11-16';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const LATE_PERIODS = [{ opensAt: '12:00', closesAt: '01:00' }];

interface RotaShift {
  id: string;
  endsAt: string;
  noCloseTime: boolean;
}

interface Rota {
  shifts: RotaShift[];
  closedDates: string[];
}

describe('Special Days with their own hours per Department', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let samsShift: RotaShift;
  let alexsShift: RotaShift;

  function venuePath(path: string) {
    return `/api/venues/${venue.id}${path}`;
  }

  type DepartmentWeek = { departmentId: string; weekStart?: string };

  function rotaPath({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return venuePath(`/departments/${departmentId}/rotas/${weekStart}`);
  }

  async function rotaOf({ departmentId, weekStart = THIS_WEEK }: DepartmentWeek) {
    return (await (await app.request('GET', rotaPath({ departmentId, weekStart }), { as: OWNER })).json()) as Rota;
  }

  type ShiftOfArguments = { departmentId: string; shiftId: string };

  async function shiftOf({ departmentId, shiftId }: ShiftOfArguments) {
    return (await rotaOf({ departmentId })).shifts.find(({ id }) => id === shiftId);
  }

  type AddUntilCloseShiftArguments = { departmentId: string; staffMemberId: string };

  async function addUntilCloseShift({ departmentId, staffMemberId }: AddUntilCloseShiftArguments) {
    const added = await app.request('POST', `${rotaPath({ departmentId })}/shifts`, {
      as: OWNER,
      body: { staffMemberId, startsAt: THIS_MONDAY_18_00, untilClose: true },
    });
    return (await added.json()) as RotaShift;
  }

  type SetHoursArguments = { departmentId: string; closesAt: string };

  function setHours({ departmentId, closesAt }: SetHoursArguments) {
    return app.request('PUT', venuePath(`/departments/${departmentId}/opening-hours`), {
      as: OWNER,
      body: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt }] },
    });
  }

  function addSpecialDay(body: object) {
    return app.request('POST', venuePath('/special-days'), {
      as: OWNER,
      body: { date: THIS_MONDAY, note: null, periods: LATE_PERIODS, ...body },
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
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    await setHours({ departmentId: kitchen.id, closesAt: '22:00' });
    await setHours({ departmentId: bar.id, closesAt: '23:00' });
    samsShift = await addUntilCloseShift({ departmentId: kitchen.id, staffMemberId: sam.id });
    alexsShift = await addUntilCloseShift({ departmentId: bar.id, staffMemberId: alex.id });
  });

  afterEach(() => app.close());

  describe('when the Owner opens the Venue late on Monday but keeps the Kitchen on its usual Opening Hours', () => {
    let specialDay: { id: string };

    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'usual' }] });
      specialDay = (await response.clone().json()) as { id: string };
    });

    it('saves the Kitchen as keeping its usual Opening Hours', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({ periods: LATE_PERIODS, departments: [{ departmentId: kitchen.id, hours: 'usual' }] }),
      ]);
    });

    it("leaves Monday open on the Kitchen's Rota", async () => {
      expect((await rotaOf({ departmentId: kitchen.id })).closedDates).toEqual([]);
    });

    it("keeps a close time on the Kitchen's Until Close Shift", async () => {
      expect((await shiftOf({ departmentId: kitchen.id, shiftId: samsShift.id }))?.noCloseTime).toBe(false);
    });

    it("ends the Kitchen's Until Close Shift at its usual close and the Bar's at the late close", async () => {
      expect([
        (await shiftOf({ departmentId: kitchen.id, shiftId: samsShift.id }))?.endsAt,
        (await shiftOf({ departmentId: bar.id, shiftId: alexsShift.id }))?.endsAt,
      ]).toEqual(['2026-11-16T22:30:00.000Z', '2026-11-17T02:00:00.000Z']);
    });

    describe('when the Owner edits it so the Kitchen follows the Special Day too', () => {
      beforeEach(async () => {
        response = await app.request('PUT', venuePath(`/special-days/${specialDay.id}`), {
          as: OWNER,
          body: { date: THIS_MONDAY, note: null, periods: LATE_PERIODS, departments: [] },
        });
      });

      it("moves the Kitchen's Until Close Shift to the late close", async () => {
        expect((await shiftOf({ departmentId: kitchen.id, shiftId: samsShift.id }))?.endsAt).toBe(
          '2026-11-17T01:30:00.000Z',
        );
      });
    });
  });

  describe('when the Owner closes the Kitchen on Monday and opens the Bar late', () => {
    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'closed' }] });
    });

    it("marks Monday closed on the Kitchen's Rota only", async () => {
      expect([
        (await rotaOf({ departmentId: kitchen.id })).closedDates,
        (await rotaOf({ departmentId: bar.id })).closedDates,
      ]).toEqual([[THIS_MONDAY], []]);
    });

    it("ends the Bar's Until Close Shift at the late close", async () => {
      expect((await shiftOf({ departmentId: bar.id, shiftId: alexsShift.id }))?.endsAt).toBe(
        '2026-11-17T02:00:00.000Z',
      );
    });

    it("marks the Kitchen's Until Close Shift as having no close time", async () => {
      expect((await shiftOf({ departmentId: kitchen.id, shiftId: samsShift.id }))?.noCloseTime).toBe(true);
    });

    it('lists the Special Day with the Kitchen closed', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([
        expect.objectContaining({ date: THIS_MONDAY, departments: [{ departmentId: kitchen.id, hours: 'closed' }] }),
      ]);
    });
  });

  describe('when the Owner gives the Kitchen its own hours on the Special Day', () => {
    beforeEach(async () => {
      response = await addSpecialDay({
        departments: [{ departmentId: kitchen.id, hours: 'open', periods: [{ opensAt: '12:00', closesAt: '20:00' }] }],
      });
    });

    it("ends the Kitchen's Until Close Shift at the Kitchen's own close", async () => {
      expect((await shiftOf({ departmentId: kitchen.id, shiftId: samsShift.id }))?.endsAt).toBe(
        '2026-11-16T20:30:00.000Z',
      );
    });
  });
});
