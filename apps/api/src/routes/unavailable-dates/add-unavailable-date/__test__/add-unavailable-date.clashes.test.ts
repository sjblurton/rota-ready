import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createShift, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SUSAN = { name: 'Susan Clarke', role: 'Bar', email: 'susan@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Bar', email: 'jo@example.com', phone: null };
const NOW = '2026-03-02T12:00:00.000Z';
const HOLIDAY_WEEK = '2026-08-03';
const HOLIDAY = { firstDate: '2026-08-04', lastDate: '2026-08-10' };

type Venue = { id: string };
type StaffMember = { id: string };
type Rota = { id: string; venueId: string };
type SeededShift = { id: string; departmentId: string };

describe('POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-dates over Shifts', () => {
  let app: TestApp;
  let response: Response;
  let venue: Venue;
  let susan: StaffMember;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    susan = await createActiveStaffMember(app.db, venue.id, SUSAN);
  });

  afterEach(() => app.close());

  function addUnavailableDate(body: object) {
    return app.request('POST', `/api/venues/${venue.id}/staff-members/${susan.id}/unavailable-dates`, {
      as: OWNER,
      body,
    });
  }

  async function clashingShiftsOf(added: Response) {
    return ((await added.json()) as { clashingShifts: unknown }).clashingShifts;
  }

  describe('when Susan has Shifts in and around her holiday, and Jo has one in it', () => {
    let overnightIntoHoliday: SeededShift;
    let inHoliday: SeededShift;

    beforeEach(async () => {
      const rota: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: HOLIDAY_WEEK });
      const nextRota: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-08-10' });
      const jo = await createActiveStaffMember(app.db, venue.id, JO);
      await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-08-03T11:00:00Z',
        endsAt: '2026-08-03T17:00:00Z',
      });
      overnightIntoHoliday = await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-08-03T20:00:00Z',
        endsAt: '2026-08-04T01:00:00Z',
      });
      inHoliday = await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-08-05T08:00:00Z',
        endsAt: '2026-08-05T16:00:00Z',
      });
      const deleted = await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-08-07T08:00:00Z',
        endsAt: '2026-08-07T16:00:00Z',
      });
      await app.db.shift.update({ where: { id: deleted.id }, data: { deletedAt: new Date(NOW) } });
      await createShift(app.db, {
        rota: nextRota,
        staffMemberId: susan.id,
        startsAt: '2026-08-10T23:00:00Z',
        endsAt: '2026-08-11T05:00:00Z',
      });
      await createShift(app.db, {
        rota,
        staffMemberId: jo.id,
        startsAt: '2026-08-05T08:00:00Z',
        endsAt: '2026-08-05T16:00:00Z',
      });
      response = await addUnavailableDate(HOLIDAY);
    });

    it('saves it', () => {
      expect(response.status).toBe(201);
    });

    it("lists Susan's live Shifts that overlap it, including the Overnight Shift running into its first day, in the Venue's timezone", async () => {
      expect(await clashingShiftsOf(response)).toEqual([
        {
          id: overnightIntoHoliday.id,
          departmentId: overnightIntoHoliday.departmentId,
          weekStart: HOLIDAY_WEEK,
          startsAt: '2026-08-03T20:00:00.000Z',
          endsAt: '2026-08-04T01:00:00.000Z',
          untilClose: false,
        },
        {
          id: inHoliday.id,
          departmentId: inHoliday.departmentId,
          weekStart: HOLIDAY_WEEK,
          startsAt: '2026-08-05T08:00:00.000Z',
          endsAt: '2026-08-05T16:00:00.000Z',
          untilClose: false,
        },
      ]);
    });
  });

  describe('when Susan is off sick from yesterday to tomorrow, with a Shift on each day', () => {
    let today: SeededShift;
    let tomorrow: SeededShift;

    beforeEach(async () => {
      const rota: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-03-02' });
      const lastWeek: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-02-23' });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-01T09:00:00Z',
        endsAt: '2026-03-01T17:00:00Z',
      });
      today = await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-03-02T09:00:00Z',
        endsAt: '2026-03-02T17:00:00Z',
      });
      tomorrow = await createShift(app.db, {
        rota,
        staffMemberId: susan.id,
        startsAt: '2026-03-03T09:00:00Z',
        endsAt: '2026-03-03T17:00:00Z',
      });
      response = await addUnavailableDate({ firstDate: '2026-03-01', lastDate: '2026-03-03' });
    });

    it("lists only the Shifts that haven't ended yet", async () => {
      expect(((await clashingShiftsOf(response)) as { id: string }[]).map(({ id }) => id)).toEqual([
        today.id,
        tomorrow.id,
      ]);
    });
  });
});
