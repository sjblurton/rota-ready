import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const LAST_YEAR = '2025-06-01T12:00:00.000Z';
const NOW = '2026-01-05T12:00:00.000Z';
const LAST_CHRISTMAS = '2025-12-25';
const YESTERDAY = '2026-01-04';
const CHRISTMAS_EVE = '2026-12-24';
const CHRISTMAS = '2026-12-25';
const NEW_YEARS_EVE = '2026-12-31';
const SHORT_DAY = { opensAt: '11:00', closesAt: '16:00' };
const PARTY_PAST_MIDNIGHT = { opensAt: '19:00', closesAt: '02:00' };

interface SpecialDay {
  id: string;
}

describe('PUT /api/venues/:venueId/special-days/:specialDayId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let christmas: SpecialDay;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    christmas = await addSpecialDay(ownVenue.id, { date: CHRISTMAS, note: 'Christmas Day', periods: [] });
  });

  afterEach(() => app.close());

  function specialDaysPath(venueId: string) {
    return `/api/venues/${venueId}/special-days`;
  }

  type SpecialDayPathArguments = { venueId: string; specialDayId: string };

  function specialDayPath({ venueId, specialDayId }: SpecialDayPathArguments) {
    return `${specialDaysPath(venueId)}/${specialDayId}`;
  }

  async function addSpecialDay(venueId: string, body: object, as = OWNER): Promise<SpecialDay> {
    return (await app.request('POST', specialDaysPath(venueId), { as, body })).json() as Promise<SpecialDay>;
  }

  type EditSpecialDayArguments = { venueId: string; specialDayId: string; body: object; as?: typeof OWNER };

  function editSpecialDay({ venueId, specialDayId, body, as = OWNER }: EditSpecialDayArguments) {
    return app.request('PUT', specialDayPath({ venueId, specialDayId }), { as, body });
  }

  async function specialDaysOf(venueId: string, as = OWNER) {
    return (await app.request('GET', specialDaysPath(venueId), { as })).json();
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', specialDayPath({ venueId: ownVenue.id, specialDayId: christmas.id }), {
        body: { date: CHRISTMAS, note: null, periods: [SHORT_DAY] },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let anchorChristmas: SpecialDay;

    beforeEach(async () => {
      anchorChristmas = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] }, OTHER_OWNER);
      response = await editSpecialDay({
        venueId: otherVenue.id,
        specialDayId: anchorChristmas.id,
        body: {
          date: CHRISTMAS,
          note: null,
          periods: [SHORT_DAY],
        },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Special Day unchanged", async () => {
      expect(await specialDaysOf(otherVenue.id, OTHER_OWNER)).toEqual([expect.objectContaining({ periods: [] })]);
    });
  });

  describe("when the Owner edits another venue's Special Day through their own venue", () => {
    let anchorChristmas: SpecialDay;

    beforeEach(async () => {
      anchorChristmas = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] }, OTHER_OWNER);
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: anchorChristmas.id,
        body: { date: CHRISTMAS, note: null, periods: [SHORT_DAY] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Special Day unchanged", async () => {
      expect(await specialDaysOf(otherVenue.id, OTHER_OWNER)).toEqual([expect.objectContaining({ periods: [] })]);
    });
  });

  describe('when the Special Day id is not a uuid', () => {
    beforeEach(async () => {
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: 'christmas',
        body: { date: CHRISTMAS, note: null, periods: [] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner moves it to Christmas Eve, open with its own hours and a new note', () => {
    beforeEach(async () => {
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: christmas.id,
        body: {
          date: CHRISTMAS_EVE,
          note: 'Christmas Eve',
          periods: [PARTY_PAST_MIDNIGHT, SHORT_DAY],
        },
      });
    });

    it('responds with 200 and the changed Special Day', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          id: christmas.id,
          date: CHRISTMAS_EVE,
          note: 'Christmas Eve',
          periods: [SHORT_DAY, PARTY_PAST_MIDNIGHT],
          departments: [],
          repeatsEveryYear: false,
          followsBankHoliday: null,
        },
      ]);
    });

    describe('when the Owner then closes it all day with no note', () => {
      beforeEach(async () => {
        await editSpecialDay({
          venueId: ownVenue.id,
          specialDayId: christmas.id,
          body: { date: CHRISTMAS_EVE, note: null, periods: [] },
        });
      });

      it('lists it closed, with no note', async () => {
        expect(await specialDaysOf(ownVenue.id)).toEqual([
          {
            id: christmas.id,
            date: CHRISTMAS_EVE,
            note: null,
            periods: [],
            departments: [],
            repeatsEveryYear: false,
            followsBankHoliday: null,
          },
        ]);
      });
    });
  });

  describe('when the Owner moves it onto a date that has another Special Day', () => {
    beforeEach(async () => {
      await addSpecialDay(ownVenue.id, { date: NEW_YEARS_EVE, note: null, periods: [PARTY_PAST_MIDNIGHT] });
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: christmas.id,
        body: { date: NEW_YEARS_EVE, note: null, periods: [] },
      });
    });

    it('responds with 409 and the special_day_taken code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_taken' }]);
    });

    it('keeps both as they were', async () => {
      expect(await specialDaysOf(ownVenue.id)).toEqual([
        expect.objectContaining({ date: CHRISTMAS, periods: [] }),
        expect.objectContaining({ date: NEW_YEARS_EVE, periods: [PARTY_PAST_MIDNIGHT] }),
      ]);
    });
  });

  describe('when the Owner moves it to a date that has passed', () => {
    beforeEach(async () => {
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: christmas.id,
        body: { date: YESTERDAY, note: null, periods: [] },
      });
    });

    it('responds with 409 and the special_day_past code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
    });
  });

  describe('when the Special Day has passed', () => {
    let lastChristmas: SpecialDay;

    beforeEach(async () => {
      app.setClock(LAST_YEAR);
      lastChristmas = await addSpecialDay(ownVenue.id, { date: LAST_CHRISTMAS, note: null, periods: [] });
      app.setClock(NOW);
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: lastChristmas.id,
        body: {
          date: LAST_CHRISTMAS,
          note: null,
          periods: [SHORT_DAY],
        },
      });
    });

    it('responds with 409 and the special_day_past code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
    });

    it('keeps it closed', async () => {
      expect(await app.db.specialDayPeriod.count({ where: { specialDayId: lastChristmas.id } })).toBe(0);
    });
  });

  describe('when the periods overlap', () => {
    beforeEach(async () => {
      response = await editSpecialDay({
        venueId: ownVenue.id,
        specialDayId: christmas.id,
        body: {
          date: CHRISTMAS,
          note: null,
          periods: [SHORT_DAY, { opensAt: '15:00', closesAt: '18:00' }],
        },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps it as it was', async () => {
      expect(await specialDaysOf(ownVenue.id)).toEqual([
        {
          id: christmas.id,
          date: CHRISTMAS,
          note: 'Christmas Day',
          periods: [],
          departments: [],
          repeatsEveryYear: false,
          followsBankHoliday: null,
        },
      ]);
    });
  });
});
