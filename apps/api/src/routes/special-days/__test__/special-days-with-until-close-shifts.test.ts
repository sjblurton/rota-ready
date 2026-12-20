import { weekDays } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const MONDAY = 1;
const THIS_WEEK = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const THIS_MONDAY = '2026-11-16';
const NEXT_MONDAY = '2026-11-23';
const THIS_MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const THIS_MONDAY_19_00 = '2026-11-16T19:00:00.000Z';
const NEXT_MONDAY_09_00 = '2026-11-23T09:00:00.000Z';
const NEXT_MONDAY_13_00 = '2026-11-23T13:00:00.000Z';
const NEXT_MONDAY_18_00 = '2026-11-23T18:00:00.000Z';
const CLOSES_AT_21_00 = [{ opensAt: '18:00', closesAt: '21:00' }];

interface RotaShift {
  id: string;
  startsAt: string;
  endsAt: string;
  changed: boolean;
  noCloseTime: boolean;
}

interface Rota {
  shifts: RotaShift[];
  closedDates: string[];
}

describe('Special Days with Until Close Shifts on the Rota', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let startedToday: { id: string };
  let nextWeeks: { id: string };

  function venuePath(path = '') {
    return `/api/venues/${venue.id}${path}`;
  }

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

  function addSpecialDay(body: object, as = OWNER) {
    return app.request('POST', venuePath('/special-days'), { as, body });
  }

  async function rotaOf(weekStart: string) {
    return (await (
      await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`, { as: OWNER })
    ).json()) as Rota;
  }

  type ShiftOnRotaArguments = { weekStart: string; shiftId: string };

  async function shiftOnRota({ weekStart, shiftId }: ShiftOnRotaArguments) {
    return (await rotaOf(weekStart)).shifts.find(({ id }) => id === shiftId);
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
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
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

  describe('when a member of another venue adds a Special Day', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
      response = await addSpecialDay({ date: NEXT_MONDAY, note: null, periods: CLOSES_AT_21_00 }, OTHER_OWNER);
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

  describe('when the Owner gives next Monday a Special Day that closes at 21:00', () => {
    let specialDay: { id: string };

    beforeEach(async () => {
      response = await addSpecialDay({ date: NEXT_MONDAY, note: 'Quiz night', periods: CLOSES_AT_21_00 });
      specialDay = (await response.json()) as { id: string };
    });

    it("ends next Week's Shift an hour after the Special Day's close, without making it a Changed Shift", async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
        endsAt: '2026-11-23T22:00:00.000Z',
        changed: false,
        noCloseTime: false,
      });
    });

    describe('when the Owner moves its close to 01:00', () => {
      beforeEach(async () => {
        await app.request('PUT', venuePath(`/special-days/${specialDay.id}`), {
          as: OWNER,
          body: { date: NEXT_MONDAY, note: 'Quiz night', periods: [{ opensAt: '18:00', closesAt: '01:00' }] },
        });
      });

      it("ends next Week's Shift an hour after the new close", async () => {
        expect((await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id }))?.endsAt).toBe(
          '2026-11-24T02:00:00.000Z',
        );
      });
    });

    describe('when the Owner changes it to closed', () => {
      beforeEach(async () => {
        await app.request('PUT', venuePath(`/special-days/${specialDay.id}`), {
          as: OWNER,
          body: { date: NEXT_MONDAY, note: 'Quiz night', periods: [] },
        });
      });

      it("keeps next Week's Shift ending at 22:00 and marks it as having no close time", async () => {
        expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
          endsAt: '2026-11-23T22:00:00.000Z',
          noCloseTime: true,
        });
      });
    });

    describe('when the Owner removes it', () => {
      beforeEach(async () => {
        await app.request('DELETE', venuePath(`/special-days/${specialDay.id}`), { as: OWNER });
      });

      it("ends next Week's Shift at Monday's Opening Hours close again", async () => {
        expect((await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id }))?.endsAt).toBe(
          '2026-11-24T00:00:00.000Z',
        );
      });
    });
  });

  describe('when the Owner gives today a Special Day that closes at 21:00', () => {
    beforeEach(async () => {
      await addSpecialDay({ date: THIS_MONDAY, note: null, periods: CLOSES_AT_21_00 });
    });

    it('keeps the end of the Shift that has started', async () => {
      expect((await shiftOnRota({ weekStart: THIS_WEEK, shiftId: startedToday.id }))?.endsAt).toBe(
        '2026-11-17T00:00:00.000Z',
      );
    });
  });

  describe('when next Monday also has a Shift from 09:00 to 13:00 and the Owner closes the Venue that day', () => {
    let deepClean: { id: string };

    beforeEach(async () => {
      deepClean = await addShift(NEXT_WEEK, {
        staffMemberId: sam.id,
        startsAt: NEXT_MONDAY_09_00,
        endsAt: NEXT_MONDAY_13_00,
      });
      response = await addSpecialDay({ date: NEXT_MONDAY, note: 'Deep clean', periods: [] });
    });

    it('responds with 201', () => {
      expect(response.status).toBe(201);
    });

    it('keeps the Shift from 09:00 to 13:00 as it was', async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: deepClean.id })).toMatchObject({
        startsAt: NEXT_MONDAY_09_00,
        endsAt: NEXT_MONDAY_13_00,
      });
    });

    it('keeps the Until Close Shift ending at midnight and marks it as having no close time', async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
        endsAt: '2026-11-24T00:00:00.000Z',
        noCloseTime: true,
      });
    });

    it('lists next Monday as closed, as well as the days with no Opening Hours', async () => {
      expect((await rotaOf(NEXT_WEEK)).closedDates).toEqual(weekDays(NEXT_MONDAY));
    });
  });
});
