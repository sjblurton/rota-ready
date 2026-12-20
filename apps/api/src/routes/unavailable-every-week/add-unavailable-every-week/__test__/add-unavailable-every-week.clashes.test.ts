import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createShift, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SUSAN = { name: 'Susan Clarke', role: 'Bar', email: 'susan@example.com', phone: null };
const NOW = '2026-03-02T12:00:00.000Z';

type Venue = { id: string };
type StaffMember = { id: string };
type Rota = { id: string; venueId: string };
type SeededShift = { id: string; departmentId: string };

describe('POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-every-week over Shifts', () => {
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

  function addEveryWeek(body: object) {
    return app.request('POST', `/api/venues/${venue.id}/staff-members/${susan.id}/unavailable-every-week`, {
      as: OWNER,
      body,
    });
  }

  async function clashingShiftIdsOf(added: Response) {
    return ((await added.json()) as { clashingShifts: { id: string }[] }).clashingShifts.map(({ id }) => id);
  }

  describe('when Susan has Shifts on Mondays and other days, and becomes Unavailable every Monday', () => {
    let laterToday: SeededShift;
    let overnightIntoMonday: SeededShift;
    let nextMonday: SeededShift;
    let mondayAfter: SeededShift;

    beforeEach(async () => {
      const thisWeek: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-03-02' });
      const nextWeek: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-03-09' });
      const weekAfter: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-03-16' });
      await createShift(app.db, {
        rota: thisWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-02T07:00:00Z',
        endsAt: '2026-03-02T11:00:00Z',
      });
      laterToday = await createShift(app.db, {
        rota: thisWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-02T13:00:00Z',
        endsAt: '2026-03-02T17:00:00Z',
      });
      await createShift(app.db, {
        rota: thisWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-03T09:00:00Z',
        endsAt: '2026-03-03T17:00:00Z',
      });
      overnightIntoMonday = await createShift(app.db, {
        rota: thisWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-08T21:00:00Z',
        endsAt: '2026-03-09T02:00:00Z',
      });
      nextMonday = await createShift(app.db, {
        rota: nextWeek,
        staffMemberId: susan.id,
        startsAt: '2026-03-09T09:00:00Z',
        endsAt: '2026-03-09T17:00:00Z',
      });
      mondayAfter = await createShift(app.db, {
        rota: weekAfter,
        staffMemberId: susan.id,
        startsAt: '2026-03-16T09:00:00Z',
        endsAt: '2026-03-16T17:00:00Z',
      });
      response = await addEveryWeek({ days: 'monday', time: 'all_day' });
    });

    it('saves it', () => {
      expect(response.status).toBe(201);
    });

    it("lists every Monday Shift that hasn't ended, including an Overnight Shift into Monday", async () => {
      expect(await clashingShiftIdsOf(response)).toEqual([
        laterToday.id,
        overnightIntoMonday.id,
        nextMonday.id,
        mondayAfter.id,
      ]);
    });

    it('gives each Shift its Week, so the list can link to it', async () => {
      const { clashingShifts } = (await response.json()) as { clashingShifts: { weekStart: string }[] };
      expect(clashingShifts.map(({ weekStart }) => weekStart)).toEqual([
        '2026-03-02',
        '2026-03-02',
        '2026-03-09',
        '2026-03-16',
      ]);
    });
  });

  describe.each([
    { change: 'go forward', weekStart: '2026-03-23', clashing: '2026-03-29T07:00:00Z', clear: '2026-03-29T08:00:00Z' },
    { change: 'go back', weekStart: '2026-10-19', clashing: '2026-10-25T08:30:00Z', clear: '2026-10-25T09:00:00Z' },
  ])(
    'when the clocks $change on a Sunday and Susan becomes Unavailable every Sunday before 09:00',
    ({ weekStart, clashing, clear }) => {
      let fromBeforeNine: SeededShift;

      beforeEach(async () => {
        const rota: Rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
        fromBeforeNine = await createShift(app.db, {
          rota,
          staffMemberId: susan.id,
          startsAt: clashing,
          endsAt: `${clashing.slice(0, 10)}T13:00:00Z`,
        });
        await createShift(app.db, {
          rota,
          staffMemberId: susan.id,
          startsAt: clear,
          endsAt: `${clear.slice(0, 10)}T13:00:00Z`,
        });
        response = await addEveryWeek({ days: 'sunday', time: 'before', endsAt: '09:00' });
      });

      it('lists only the Shift that starts before 09:00 on the clock in London', async () => {
        expect(await clashingShiftIdsOf(response)).toEqual([fromBeforeNine.id]);
      });
    },
  );
});
