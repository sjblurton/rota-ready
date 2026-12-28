import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const CHRISTMAS_2026 = '2026-12-25';
const CHRISTMAS_2027 = '2027-12-25';
const CHRISTMAS_2028 = '2028-12-25';
const CHRISTMAS_2026_WEEK = '2026-12-21';
const CHRISTMAS_2027_WEEK = '2027-12-20';
const CHRISTMAS_2028_WEEK = '2028-12-25';
const MID_2027 = '2027-06-01T12:00:00.000Z';

interface Rota {
  shifts: { id: string; endsAt: string; noCloseTime: boolean }[];
  closedDates: string[];
}

describe('Special Days that repeat every year, on the Rota', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let christmas: { id: string };
  let christmas2028Shift: { id: string };

  function venuePath(path: string) {
    return `/api/venues/${venue.id}${path}`;
  }

  type AddUntilCloseShiftArguments = { weekStart: string; startsAt: string };

  async function addUntilCloseShift({ weekStart, startsAt }: AddUntilCloseShiftArguments) {
    const added = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}/shifts`,
      {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt, untilClose: true },
      },
    );
    return (await added.json()) as { id: string };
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
    app.setClock('2026-12-02T12:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 60,
    });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: EVERY_DAY, periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
    christmas2028Shift = await addUntilCloseShift({
      weekStart: CHRISTMAS_2028_WEEK,
      startsAt: '2028-12-25T18:00:00.000Z',
    });
    const added = await app.request('POST', venuePath('/special-days'), {
      as: OWNER,
      body: { date: CHRISTMAS_2026, note: 'Christmas Day', periods: [], repeatsEveryYear: true },
    });
    christmas = (await added.json()) as { id: string };
  });

  afterEach(() => app.close());

  it('marks Christmas Day 2028 closed on the Rota', async () => {
    expect((await rotaOf(CHRISTMAS_2028_WEEK)).closedDates).toEqual([CHRISTMAS_2028]);
  });

  it('keeps the Until Close Shift on Christmas Day 2028, with no close time', async () => {
    expect(await shiftOnRota({ weekStart: CHRISTMAS_2028_WEEK, shiftId: christmas2028Shift.id })).toMatchObject({
      endsAt: '2028-12-26T00:00:00.000Z',
      noCloseTime: true,
    });
  });

  describe('when the Owner changes Christmas Day 2026 only, then removes that change', () => {
    let shift: { id: string };

    beforeEach(async () => {
      const changed = await app.request('POST', venuePath('/special-days'), {
        as: OWNER,
        body: { date: CHRISTMAS_2026, note: null, periods: [{ opensAt: '12:00', closesAt: '16:00' }] },
      });
      shift = await addUntilCloseShift({ weekStart: CHRISTMAS_2026_WEEK, startsAt: '2026-12-25T12:00:00.000Z' });
      const { id } = (await changed.json()) as { id: string };
      await app.request('DELETE', venuePath(`/special-days/${id}`), { as: OWNER });
    });

    it('marks Christmas Day 2026 closed on the Rota again', async () => {
      expect((await rotaOf(CHRISTMAS_2026_WEEK)).closedDates).toEqual([CHRISTMAS_2026]);
    });

    it('leaves the Until Close Shift on Christmas Day 2026 with no close time', async () => {
      expect(await shiftOnRota({ weekStart: CHRISTMAS_2026_WEEK, shiftId: shift.id })).toMatchObject({
        noCloseTime: true,
      });
    });
  });

  describe('when the Owner opens Christmas Day 2027 only, 12:00–16:00', () => {
    beforeEach(async () => {
      await app.request('POST', venuePath('/special-days'), {
        as: OWNER,
        body: { date: CHRISTMAS_2027, note: null, periods: [{ opensAt: '12:00', closesAt: '16:00' }] },
      });
    });

    it('does not mark Christmas Day 2027 closed', async () => {
      expect((await rotaOf(CHRISTMAS_2027_WEEK)).closedDates).toEqual([]);
    });

    describe('when the Owner adds a Shift from 12:00 until close on Christmas Day 2027', () => {
      let shift: { id: string };

      beforeEach(async () => {
        shift = await addUntilCloseShift({ weekStart: CHRISTMAS_2027_WEEK, startsAt: '2027-12-25T12:00:00.000Z' });
      });

      it('ends it an hour after 16:00', async () => {
        expect((await shiftOnRota({ weekStart: CHRISTMAS_2027_WEEK, shiftId: shift.id }))?.endsAt).toBe(
          '2027-12-25T17:00:00.000Z',
        );
      });
    });
  });

  describe('when it has already repeated once', () => {
    beforeEach(() => {
      app.setClock(MID_2027);
    });

    describe('when the Owner opens it 18:00–21:00 every year', () => {
      beforeEach(async () => {
        response = await app.request('PUT', venuePath(`/special-days/${christmas.id}`), {
          as: OWNER,
          body: {
            date: CHRISTMAS_2027,
            note: 'Christmas Day',
            periods: [{ opensAt: '18:00', closesAt: '21:00' }],
            repeatsEveryYear: true,
          },
        });
      });

      it('responds with 200 and the same Special Day from Christmas Day 2027', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          {
            id: christmas.id,
            date: CHRISTMAS_2027,
            note: 'Christmas Day',
            periods: [{ opensAt: '18:00', closesAt: '21:00' }],
            departments: [],
            repeatsEveryYear: true,
            followsBankHoliday: null,
          },
        ]);
      });

      it('keeps Christmas Day 2026 closed on the Rota', async () => {
        expect((await rotaOf(CHRISTMAS_2026_WEEK)).closedDates).toEqual([CHRISTMAS_2026]);
      });

      it('ends the Until Close Shift on Christmas Day 2028 an hour after 21:00', async () => {
        expect((await shiftOnRota({ weekStart: CHRISTMAS_2028_WEEK, shiftId: christmas2028Shift.id }))?.endsAt).toBe(
          '2028-12-25T22:00:00.000Z',
        );
      });

      it('lists only the edited Special Day', async () => {
        expect(await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json()).toEqual([
          expect.objectContaining({ id: christmas.id }),
        ]);
      });
    });

    describe('when the Owner removes it', () => {
      beforeEach(async () => {
        response = await app.request('DELETE', venuePath(`/special-days/${christmas.id}`), { as: OWNER });
      });

      it('responds with 204', () => {
        expect(response.status).toBe(204);
      });

      it('no longer lists it', async () => {
        expect(await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json()).toEqual([]);
      });

      it('keeps Christmas Day 2026 closed on the Rota', async () => {
        expect((await rotaOf(CHRISTMAS_2026_WEEK)).closedDates).toEqual([CHRISTMAS_2026]);
      });

      it('no longer marks Christmas Day 2028 closed', async () => {
        expect((await rotaOf(CHRISTMAS_2028_WEEK)).closedDates).toEqual([]);
      });

      describe('when the Owner tries to remove it again', () => {
        beforeEach(async () => {
          response = await app.request('DELETE', venuePath(`/special-days/${christmas.id}`), { as: OWNER });
        });

        it('responds with 409 and the special_day_past code', async () => {
          expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
        });
      });
    });
  });
});
