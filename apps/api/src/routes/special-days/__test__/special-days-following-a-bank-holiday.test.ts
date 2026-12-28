import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const EASTER_MONDAY_2026 = '2026-04-06';
const EASTER_MONDAY_2027 = '2027-03-29';
const EASTER_MONDAY_2027_WEEK = '2027-03-29';
const SIXTH_OF_APRIL_2027_WEEK = '2027-04-05';
const GOOD_FRIDAY_2026 = '2026-04-03';

function division(name: string, events: { title: string; date: string }[]) {
  return { division: name, events: events.map((event) => ({ ...event, notes: '', bunting: true })) };
}

const EASTERS = [
  { title: 'Good Friday', date: GOOD_FRIDAY_2026 },
  { title: 'Easter Monday', date: EASTER_MONDAY_2026 },
  { title: 'Easter Monday', date: EASTER_MONDAY_2027 },
];

const GOV_UK = {
  'england-and-wales': division('england-and-wales', EASTERS),
  scotland: division('scotland', [{ title: 'Good Friday', date: GOOD_FRIDAY_2026 }]),
  'northern-ireland': division('northern-ireland', EASTERS),
};

const EASTER_MONDAY_CLOSED = {
  date: EASTER_MONDAY_2026,
  note: 'Easter Monday',
  periods: [],
  repeatsEveryYear: true,
  followsBankHoliday: true,
};

interface Rota {
  shifts: { id: string; noCloseTime: boolean }[];
  closedDates: string[];
}

describe('Special Days that follow a Bank Holiday every year', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let easterMonday2027Shift: { id: string };

  function venuePath(path: string, of = venue) {
    return `/api/venues/${of.id}${path}`;
  }

  function addSpecialDay(body: object, of = venue) {
    return app.request('POST', venuePath('/special-days', of), { as: OWNER, body });
  }

  async function rotaOf(weekStart: string) {
    return (await (
      await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`, { as: OWNER })
    ).json()) as Rota;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-03-20T12:00:00.000Z');
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 60,
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: EVERY_DAY, periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
    const added = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${EASTER_MONDAY_2027_WEEK}/shifts`,
      {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2027-03-29T17:00:00.000Z', untilClose: true },
      },
    );
    easterMonday2027Shift = (await added.json()) as { id: string };
    await app.request('GET', venuePath('/bank-holidays'), { as: OWNER });
  });

  afterEach(() => app.close());

  describe('when the Owner closes Easter Monday 2026, following the Bank Holiday every year', () => {
    beforeEach(async () => {
      response = await addSpecialDay(EASTER_MONDAY_CLOSED);
    });

    it('responds with 201 and the Easter Mondays it falls on', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({
          date: EASTER_MONDAY_2026,
          repeatsEveryYear: true,
          followsBankHoliday: { title: 'Easter Monday', dates: [EASTER_MONDAY_2026, EASTER_MONDAY_2027] },
        }),
      ]);
    });

    it('closes Easter Monday 2027 on the Rota', async () => {
      expect((await rotaOf(EASTER_MONDAY_2027_WEEK)).closedDates).toEqual([EASTER_MONDAY_2027]);
    });

    it('leaves 6 April 2027 open', async () => {
      expect((await rotaOf(SIXTH_OF_APRIL_2027_WEEK)).closedDates).toEqual([]);
    });

    it('leaves the Until Close Shift on Easter Monday 2027 with no close time', async () => {
      expect((await rotaOf(EASTER_MONDAY_2027_WEEK)).shifts).toEqual([
        expect.objectContaining({ id: easterMonday2027Shift.id, noCloseTime: true }),
      ]);
    });

    describe('when the Owner looks at Special Days after Easter 2026', () => {
      beforeEach(async () => {
        app.setClock('2026-04-10T12:00:00.000Z');
        response = await app.request('GET', venuePath('/special-days'), { as: OWNER });
      });

      it("shows it on next year's Easter Monday", async () => {
        expect(await response.json()).toEqual([
          expect.objectContaining({
            date: EASTER_MONDAY_2027,
            followsBankHoliday: { title: 'Easter Monday', dates: [EASTER_MONDAY_2027] },
          }),
        ]);
      });
    });

    describe('when the Owner opens it 12:00–16:00 every year after Easter 2026', () => {
      beforeEach(async () => {
        const { id } = (await response.json()) as { id: string };
        app.setClock('2026-04-10T12:00:00.000Z');
        response = await app.request('PUT', venuePath(`/special-days/${id}`), {
          as: OWNER,
          body: {
            ...EASTER_MONDAY_CLOSED,
            date: EASTER_MONDAY_2027,
            periods: [{ opensAt: '12:00', closesAt: '16:00' }],
          },
        });
      });

      it('responds with 200, still following Easter Monday', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          expect.objectContaining({
            date: EASTER_MONDAY_2027,
            followsBankHoliday: { title: 'Easter Monday', dates: [EASTER_MONDAY_2027] },
          }),
        ]);
      });

      it('no longer closes Easter Monday 2027 on the Rota', async () => {
        expect((await rotaOf(EASTER_MONDAY_2027_WEEK)).closedDates).toEqual([]);
      });
    });

    describe('when the Owner adds another Special Day following Easter Monday, from 2027', () => {
      beforeEach(async () => {
        response = await addSpecialDay({ ...EASTER_MONDAY_CLOSED, date: EASTER_MONDAY_2027 });
      });

      it('responds with 409 and the special_day_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_taken' }]);
      });
    });

    describe('when the Owner adds 6 April every year, from 2027', () => {
      beforeEach(async () => {
        response = await addSpecialDay({ date: '2027-04-06', periods: [], repeatsEveryYear: true });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when the Owner opens Easter Monday 2026 only, 12:00–16:00', () => {
      beforeEach(async () => {
        response = await addSpecialDay({
          date: EASTER_MONDAY_2026,
          periods: [{ opensAt: '12:00', closesAt: '16:00' }],
          repeatsEveryYear: false,
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('still closes Easter Monday 2027', async () => {
        expect((await rotaOf(EASTER_MONDAY_2027_WEEK)).closedDates).toEqual([EASTER_MONDAY_2027]);
      });

      describe('when the Owner removes that one-year change', () => {
        beforeEach(async () => {
          const { id } = (await response.json()) as { id: string };
          await app.request('DELETE', venuePath(`/special-days/${id}`), { as: OWNER });
        });

        it('lists it closed on Easter Monday 2026 again', async () => {
          expect(await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json()).toEqual([
            expect.objectContaining({ date: EASTER_MONDAY_2026, periods: [] }),
          ]);
        });
      });
    });

    describe('when the Venue moves to Scotland, which has no Easter Monday', () => {
      beforeEach(async () => {
        await app.request('PUT', venuePath('/bank-holidays'), { as: OWNER, body: { area: 'scotland' } });
      });

      it('leaves Easter Monday 2027 open', async () => {
        expect((await rotaOf(EASTER_MONDAY_2027_WEEK)).closedDates).toEqual([]);
      });
    });
  });

  describe('when the Owner asks to follow a Bank Holiday on a date that has none', () => {
    beforeEach(async () => {
      response = await addSpecialDay({ ...EASTER_MONDAY_CLOSED, date: '2026-04-07' });
    });

    it('responds with 409 and the special_day_not_bank_holiday code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_not_bank_holiday' }]);
    });
  });

  describe('when the Owner follows Easter Monday without repeating it', () => {
    beforeEach(async () => {
      response = await addSpecialDay({ ...EASTER_MONDAY_CLOSED, repeatsEveryYear: false });
    });

    it('saves a one-off that follows no Bank Holiday', async () => {
      expect(await response.json()).toMatchObject({ repeatsEveryYear: false, followsBankHoliday: null });
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addSpecialDay(EASTER_MONDAY_CLOSED, otherVenue);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
