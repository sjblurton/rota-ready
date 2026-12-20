import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Chef', email: 'jo@example.com', phone: null };

interface RotaBody {
  unavailableWarnings: unknown[];
  unavailable: { dates: unknown[]; everyWeek: unknown[] };
}

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart Unavailable warnings', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let sam: { id: string };
  let jo: { id: string };
  let tuesdayEvening: { id: string };
  let wednesday: { id: string };
  let friday: { id: string };

  async function rota() {
    const response = await app.request('GET', `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`, {
      as: OWNER,
    });
    return (await response.json()) as RotaBody;
  }

  async function addUnavailableDates(staffMemberId: string, body: object) {
    const response = await app.request(
      'POST',
      `/api/venues/${venue.id}/staff-members/${staffMemberId}/unavailable-dates`,
      {
        as: OWNER,
        body,
      },
    );
    return (await response.json()) as { id: string };
  }

  async function addUnavailableEveryWeek(staffMemberId: string, body: object) {
    const response = await app.request(
      'POST',
      `/api/venues/${venue.id}/staff-members/${staffMemberId}/unavailable-every-week`,
      { as: OWNER, body },
    );
    return (await response.json()) as { id: string };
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
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    const kitchenRota = await createRotaFor(app.db, {
      venueId: venue.id,
      weekStart: WEEK_START,
      departmentId: kitchen.id,
    });
    tuesdayEvening = await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: sam.id,
      startsAt: '2026-11-17T18:00:00.000Z',
      endsAt: '2026-11-17T22:00:00.000Z',
    });
    wednesday = await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: sam.id,
      startsAt: '2026-11-18T09:00:00.000Z',
      endsAt: '2026-11-18T17:00:00.000Z',
    });
    friday = await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: sam.id,
      startsAt: '2026-11-20T09:00:00.000Z',
      endsAt: '2026-11-20T17:00:00.000Z',
    });
  });

  afterEach(() => app.close());

  describe('when nobody is Unavailable', () => {
    it('returns no Unavailable warnings', async () => {
      expect((await rota()).unavailableWarnings).toEqual([]);
    });

    it('returns no unavailability for the Week', async () => {
      expect((await rota()).unavailable).toEqual({ dates: [], everyWeek: [] });
    });
  });

  describe('when Sam is Unavailable on Friday', () => {
    let fridayOff: { id: string };

    beforeEach(async () => {
      fridayOff = await addUnavailableDates(sam.id, { firstDate: '2026-11-20', note: 'Wedding' });
    });

    it('warns on the Friday Shift only, for the whole day', async () => {
      expect((await rota()).unavailableWarnings).toEqual([
        { shiftId: friday.id, clashes: [{ date: '2026-11-20', allDay: true, times: [] }] },
      ]);
    });

    it('sends the date with the Week’s unavailability', async () => {
      expect((await rota()).unavailable.dates).toEqual([
        { id: fridayOff.id, staffMemberId: sam.id, firstDate: '2026-11-20', lastDate: '2026-11-20', note: 'Wedding' },
      ]);
    });

    describe('and the Owner removes it', () => {
      beforeEach(async () => {
        await app.request(
          'DELETE',
          `/api/venues/${venue.id}/staff-members/${sam.id}/unavailable-dates/${fridayOff.id}`,
          {
            as: OWNER,
          },
        );
      });

      it('clears the warning', async () => {
        expect((await rota()).unavailableWarnings).toEqual([]);
      });
    });
  });

  describe('when Sam is Unavailable every Wednesday', () => {
    beforeEach(async () => {
      await addUnavailableEveryWeek(sam.id, { days: 'wednesday', time: 'all_day' });
    });

    it('warns on the Wednesday Shift for the whole day', async () => {
      expect((await rota()).unavailableWarnings).toEqual([
        { shiftId: wednesday.id, clashes: [{ date: '2026-11-18', allDay: true, times: [] }] },
      ]);
    });
  });

  describe('when Sam is Unavailable every day after 19:00', () => {
    beforeEach(async () => {
      await addUnavailableEveryWeek(sam.id, { days: 'every_day', time: 'after', startsAt: '19:00' });
    });

    it('warns on the Tuesday evening Shift only, for part of the day', async () => {
      expect((await rota()).unavailableWarnings).toEqual([
        {
          shiftId: tuesdayEvening.id,
          clashes: [{ date: '2026-11-17', allDay: false, times: [{ startsAt: '19:00', endsAt: null }] }],
        },
      ]);
    });
  });

  describe('when Jo, who has no Shift this Week, is Unavailable every Monday', () => {
    let mondays: { id: string };

    beforeEach(async () => {
      mondays = await addUnavailableEveryWeek(jo.id, { days: 'monday', time: 'all_day' });
    });

    it('sends it with the Week’s unavailability, for the Shift form', async () => {
      expect((await rota()).unavailable.everyWeek).toEqual([
        { id: mondays.id, staffMemberId: jo.id, days: 'monday', startsAt: null, endsAt: null },
      ]);
    });
  });

  describe('when Sam’s dates end the day before the Week, and others start the day after it ends', () => {
    beforeEach(async () => {
      await addUnavailableDates(sam.id, { firstDate: '2026-11-10', lastDate: '2026-11-15' });
      await addUnavailableDates(sam.id, { firstDate: '2026-11-24', lastDate: '2026-11-30' });
    });

    it('leaves both out of the Week’s unavailability', async () => {
      expect((await rota()).unavailable.dates).toEqual([]);
    });
  });

  describe('when Sam’s dates start on the Monday after the Week, the day an overnight Sunday Shift ends', () => {
    let nextMonday: { id: string };

    beforeEach(async () => {
      nextMonday = await addUnavailableDates(sam.id, { firstDate: '2026-11-23' });
    });

    it('keeps them in the Week’s unavailability', async () => {
      expect((await rota()).unavailable.dates).toEqual([expect.objectContaining({ id: nextMonday.id })]);
    });
  });
});
