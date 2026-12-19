import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const MONDAY = 1;
const THIS_WEEK = '2026-11-16';
const THIS_MONDAY = '2026-11-16';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const BAR_CLOSE = '2026-11-16T22:00:00.000Z';
const KITCHEN_SHIFT_STARTS = '2026-11-16T23:30:00.000Z';
const KITCHEN_SHIFT_ENDS = '2026-11-17T02:00:00.000Z';

interface RotaShift {
  id: string;
  endsAt: string;
  noCloseTime: boolean;
  notFollowingClose?: boolean;
}

describe("Until Close Shifts whose Department's close would move them over another of the Staff Member's Shifts", () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let bartender: { id: string };
  let sam: { id: string };
  let samsBarShift: { id: string };
  let samsKitchenShift: { id: string };

  function departmentPath(departmentId: string) {
    return `/api/venues/${venue.id}/departments/${departmentId}`;
  }

  function rotaPath(departmentId: string) {
    return `${departmentPath(departmentId)}/rotas/${THIS_WEEK}`;
  }

  async function barShift() {
    const rota = (await (await app.request('GET', rotaPath(bar.id), { as: OWNER })).json()) as { shifts: RotaShift[] };
    return rota.shifts.find(({ id }) => id === samsBarShift.id);
  }

  async function addShift(departmentId: string, body: object) {
    const added = await app.request('POST', `${rotaPath(departmentId)}/shifts`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...body },
    });
    return (await added.json()) as { id: string };
  }

  function setBarMondayClose(closesAt: string) {
    return app.request('PUT', `${departmentPath(bar.id)}/opening-hours`, {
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
      closeDownMinutes: 0,
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar', closeDownMinutes: 0 });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await setBarMondayClose('22:00');
    samsBarShift = await addShift(bar.id, { startsAt: THIS_MONDAY_18_00, untilClose: true, roleId: bartender.id });
    samsKitchenShift = await addShift(kitchen.id, { startsAt: KITCHEN_SHIFT_STARTS, endsAt: KITCHEN_SHIFT_ENDS });
  });

  afterEach(() => app.close());

  it("ends Sam's 18:00–close Bar Shift at the Bar's close, before the Kitchen Shift starts", async () => {
    expect(await barShift()).toMatchObject({ endsAt: BAR_CLOSE, noCloseTime: false });
  });

  describe("when the Owner moves the Bar's Monday close to 01:00, past the Kitchen Shift's start", () => {
    beforeEach(async () => {
      response = await setBarMondayClose('01:00');
    });

    it('saves the Opening Hours', () => {
      expect(response.status).toBe(200);
    });

    it('keeps the Bar Shift ending at the old close, so it does not overlap the Kitchen Shift', async () => {
      expect((await barShift())?.endsAt).toBe(BAR_CLOSE);
    });

    it('marks the Bar Shift as not following the close', async () => {
      expect(await barShift()).toMatchObject({ notFollowingClose: true, noCloseTime: false });
    });

    describe('when the Owner removes the Kitchen Shift and moves the Bar close to 00:30', () => {
      beforeEach(async () => {
        await app.request('DELETE', `${rotaPath(kitchen.id)}/shifts/${samsKitchenShift.id}`, { as: OWNER });
        await setBarMondayClose('00:30');
      });

      it('ends the Bar Shift at the new close', async () => {
        expect((await barShift())?.endsAt).toBe('2026-11-17T00:30:00.000Z');
      });

      it('clears the mark', async () => {
        expect((await barShift())?.notFollowingClose).toBeUndefined();
      });
    });
  });

  describe("when the Owner adds a 22:30–23:15 Kitchen Shift for Sam while another request moves the Bar's close to 23:00", () => {
    beforeEach(async () => {
      const lock: StaffMemberLock = await app.holdStaffMemberLock(sam.id);
      await lock.releaseInOrder([
        () =>
          app.request('POST', `${rotaPath(kitchen.id)}/shifts`, {
            as: OWNER,
            body: { staffMemberId: sam.id, startsAt: '2026-11-16T22:30:00.000Z', endsAt: '2026-11-16T23:15:00.000Z' },
          }),
        () => setBarMondayClose('23:00'),
      ]);
    });

    it('keeps the Bar Shift ending at the old close and marks it', async () => {
      expect(await barShift()).toMatchObject({ endsAt: BAR_CLOSE, notFollowingClose: true });
    });
  });

  describe("when the Owner moves the Bar's Monday close to 23:00, before the Kitchen Shift starts", () => {
    beforeEach(async () => {
      await setBarMondayClose('23:00');
    });

    it('moves the Bar Shift to the new close', async () => {
      expect((await barShift())?.endsAt).toBe('2026-11-16T23:00:00.000Z');
    });

    it('does not mark it as not following the close', async () => {
      expect((await barShift())?.notFollowingClose).toBeUndefined();
    });
  });

  describe("when the Owner gives the Bar two hours' Close-down Time, which would end the Shift at midnight", () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath(bar.id), { as: OWNER, body: { closeDownMinutes: 120 } });
    });

    it('keeps the Bar Shift ending at the old close and marks it', async () => {
      expect(await barShift()).toMatchObject({ endsAt: BAR_CLOSE, notFollowingClose: true });
    });
  });

  describe('when the Owner gives Monday a Special Day on which the Bar closes at 01:00', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/venues/${venue.id}/special-days`, {
        as: OWNER,
        body: { date: THIS_MONDAY, note: null, periods: [{ opensAt: '12:00', closesAt: '01:00' }] },
      });
    });

    it('saves the Special Day', () => {
      expect(response.status).toBe(201);
    });

    it('keeps the Bar Shift ending at the old close and marks it', async () => {
      expect(await barShift()).toMatchObject({ endsAt: BAR_CLOSE, notFollowingClose: true });
    });
  });
});
