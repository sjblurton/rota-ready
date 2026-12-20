import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const MONDAY = 1;
const TUESDAY = 2;
const LAST_WEEK = '2026-11-09';
const THIS_WEEK = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const LAST_MONDAY_18_00 = '2026-11-09T18:00:00.000Z';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const THIS_MONDAY_19_00 = '2026-11-16T19:00:00.000Z';
const NEXT_MONDAY_18_00 = '2026-11-23T18:00:00.000Z';
const NEXT_TUESDAY_08_00 = '2026-11-24T08:00:00.000Z';

interface RotaShift {
  id: string;
  endsAt: string;
  changed: boolean;
  noCloseTime: boolean;
}

describe('PUT /api/venues/:venueId/opening-hours with Until Close Shifts on the Rota', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let lastWeeks: { id: string };
  let startedToday: { id: string };
  let nextWeeks: { id: string };

  async function addShift(weekStart: string, body: object) {
    const added = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}/shifts`,
      {
        as: OWNER,
        body,
      },
    );
    return (await added.json()) as { id: string };
  }

  async function setOpeningHours(body: object, as = OWNER) {
    return app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, { as, body });
  }

  type ShiftOnRotaArguments = { weekStart: string; shiftId: string };

  async function shiftOnRota({ weekStart, shiftId }: ShiftOnRotaArguments) {
    const rota = (await (
      await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`, { as: OWNER })
    ).json()) as {
      shifts: RotaShift[];
    };
    return rota.shifts.find(({ id }) => id === shiftId);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-02T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 60,
    });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await setOpeningHours({ weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] });
    lastWeeks = await addShift(LAST_WEEK, { staffMemberId: sam.id, startsAt: LAST_MONDAY_18_00, untilClose: true });
    startedToday = await addShift(THIS_WEEK, {
      staffMemberId: sam.id,
      startsAt: THIS_MONDAY_18_00,
      untilClose: true,
    });
    nextWeeks = await addShift(NEXT_WEEK, { staffMemberId: sam.id, startsAt: NEXT_MONDAY_18_00, untilClose: true });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/publish`, {
      as: OWNER,
    });
    app.setClock(THIS_MONDAY_19_00);
  });

  afterEach(() => app.close());

  describe('when a member of another venue changes the hours', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
      response = await setOpeningHours(
        { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '01:00' }] },
        OTHER_OWNER,
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it("leaves next Week's Shift ending at midnight", async () => {
      expect((await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id }))?.endsAt).toBe(
        '2026-11-24T00:00:00.000Z',
      );
    });
  });

  describe("when the Owner moves Monday's close to 01:00", () => {
    beforeEach(async () => {
      response = await setOpeningHours({
        weekdays: [MONDAY],
        periods: [{ opensAt: '18:00', closesAt: '01:00' }],
      });
    });

    it("ends next Week's Shift at the new close plus Close-down Time, without making it a Changed Shift", async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
        endsAt: '2026-11-24T02:00:00.000Z',
        changed: false,
        noCloseTime: false,
      });
    });

    it('keeps the end of a Shift that has started', async () => {
      expect((await shiftOnRota({ weekStart: THIS_WEEK, shiftId: startedToday.id }))?.endsAt).toBe(
        '2026-11-17T00:00:00.000Z',
      );
    });

    it("keeps the end of last Week's Shift", async () => {
      expect((await shiftOnRota({ weekStart: LAST_WEEK, shiftId: lastWeeks.id }))?.endsAt).toBe(
        '2026-11-10T00:00:00.000Z',
      );
    });
  });

  describe('when the Owner closes the Venue on Mondays', () => {
    beforeEach(async () => {
      await setOpeningHours({ weekdays: [MONDAY], periods: [] });
    });

    it("keeps next Week's Shift ending at midnight and marks it as having no close time", async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
        endsAt: '2026-11-24T00:00:00.000Z',
        changed: false,
        noCloseTime: true,
      });
    });

    it('does not mark a Shift that has started', async () => {
      expect((await shiftOnRota({ weekStart: THIS_WEEK, shiftId: startedToday.id }))?.noCloseTime).toBe(false);
    });

    describe('when the Owner opens on Mondays again', () => {
      beforeEach(async () => {
        await setOpeningHours({ weekdays: [MONDAY], periods: [{ opensAt: '17:00', closesAt: '22:00' }] });
      });

      it("ends next Week's Shift at the new close and clears the mark", async () => {
        expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
          endsAt: '2026-11-23T23:00:00.000Z',
          noCloseTime: false,
        });
      });
    });
  });

  describe("when a Tuesday Until Close Shift starts at 08:00 and the Owner moves Tuesday's close so it would last over 16 hours", () => {
    let nextTuesdays: { id: string };

    beforeEach(async () => {
      await setOpeningHours({ weekdays: [TUESDAY], periods: [{ opensAt: '08:00', closesAt: '20:00' }] });
      nextTuesdays = await addShift(NEXT_WEEK, {
        staffMemberId: sam.id,
        startsAt: NEXT_TUESDAY_08_00,
        untilClose: true,
      });
      await setOpeningHours({ weekdays: [TUESDAY], periods: [{ opensAt: '08:00', closesAt: '23:30' }] });
    });

    it('keeps its end and marks it as having no close time', async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextTuesdays.id })).toMatchObject({
        endsAt: '2026-11-24T21:00:00.000Z',
        noCloseTime: true,
      });
    });
  });
});
