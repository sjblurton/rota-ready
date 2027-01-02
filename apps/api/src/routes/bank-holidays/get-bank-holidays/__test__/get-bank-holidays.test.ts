import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NEW_YEAR = '2026-01-05T12:00:00.000Z';
const BOXING_DAY = { title: 'Boxing Day', date: '2025-12-26' };
const GOOD_FRIDAY = { title: 'Good Friday', date: '2026-04-03' };
const EASTER_MONDAY = { title: 'Easter Monday', date: '2026-04-06' };
const EARLY_MAY = { title: 'Early May bank holiday', date: '2026-05-04' };
const SPRING = { title: 'Spring bank holiday', date: '2026-05-25' };
const SUMMER = { title: 'Summer bank holiday', date: '2026-08-31' };
const CHRISTMAS = { title: 'Christmas Day', date: '2026-12-25' };
const BOXING_DAY_SUBSTITUTE = { title: 'Boxing Day', date: '2026-12-28' };
const NEW_YEARS_DAY = { title: 'New Year’s Day', date: '2027-01-01' };
const SECOND_JANUARY = { title: '2nd January', date: '2027-01-04' };
const GOOD_FRIDAY_2027 = { title: 'Good Friday', date: '2027-03-26' };

const threeSoonerThanThat = [
  { title: 'Day 1', date: '2026-01-06' },
  { title: 'Day 2', date: '2026-01-07' },
  { title: 'Day 3', date: '2026-01-08' },
];

const division = (name: string, events: { title: string; date: string }[]) => ({
  division: name,
  events: events.map((event) => ({ ...event, notes: '', bunting: true })),
});

function govUkWith(
  englandAndWales: { title: string; date: string }[],
  scotland: { title: string; date: string }[] = [],
) {
  return {
    'england-and-wales': division('england-and-wales', englandAndWales),
    scotland: division('scotland', scotland),
    'northern-ireland': division('northern-ireland', []),
  };
}

describe('GET /api/venues/:venueId/bank-holidays', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NEW_YEAR);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function bankHolidaysOf(venueId: string, as = OWNER) {
    return app.request('GET', `/api/venues/${venueId}/bank-holidays`, { as });
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/venues/${ownVenue.id}/bank-holidays`);
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      app.govUk.answerWith(govUkWith([GOOD_FRIDAY]));
      response = await app.request('GET', `/api/venues/${otherVenue.id}/bank-holidays`, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when gov.uk has no Bank Holiday in the next 30 days', () => {
    beforeEach(async () => {
      app.govUk.answerWith(govUkWith([BOXING_DAY, SPRING, GOOD_FRIDAY, EASTER_MONDAY, EARLY_MAY]));
      response = await bankHolidaysOf(ownVenue.id);
    });

    it('responds with England and Wales, the next 3 Bank Holidays in date order, then the rest', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { area: 'england_and_wales', upcoming: [GOOD_FRIDAY, EASTER_MONDAY, EARLY_MAY], later: [SPRING] },
      ]);
    });

    describe('when the Owner looks again later that day', () => {
      beforeEach(async () => {
        app.setClock('2026-01-05T20:00:00.000Z');
        app.govUk.answerWith(govUkWith([SUMMER]));
        response = await bankHolidaysOf(ownVenue.id);
      });

      it('answers from the copy without asking gov.uk again', async () => {
        expect([app.govUk.fetches(), await response.json()]).toEqual([
          1,
          { area: 'england_and_wales', upcoming: [GOOD_FRIDAY, EASTER_MONDAY, EARLY_MAY], later: [SPRING] },
        ]);
      });
    });

    describe('when the Owner looks again the next day', () => {
      beforeEach(async () => {
        app.setClock('2026-01-06T12:00:00.000Z');
        app.govUk.answerWith(govUkWith([SUMMER]));
        response = await bankHolidaysOf(ownVenue.id);
      });

      it("answers with gov.uk's new list", async () => {
        expect(await response.json()).toEqual({ area: 'england_and_wales', upcoming: [SUMMER], later: [] });
      });
    });

    describe('when gov.uk fails the next day', () => {
      beforeEach(async () => {
        app.setClock('2026-01-06T12:00:00.000Z');
        app.govUk.fail();
        response = await bankHolidaysOf(ownVenue.id);
      });

      it('responds with 200 and the last copy', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          { area: 'england_and_wales', upcoming: [GOOD_FRIDAY, EASTER_MONDAY, EARLY_MAY], later: [SPRING] },
        ]);
      });

      describe('when the Owner looks again within the hour', () => {
        beforeEach(async () => {
          app.setClock('2026-01-06T12:59:00.000Z');
          await bankHolidaysOf(ownVenue.id);
        });

        it('waits before asking gov.uk again', () => {
          expect(app.govUk.fetches()).toBe(2);
        });
      });

      describe('when the Owner looks again an hour later and gov.uk is back', () => {
        beforeEach(async () => {
          app.setClock('2026-01-06T13:00:00.000Z');
          app.govUk.answerWith(govUkWith([SUMMER]));
          response = await bankHolidaysOf(ownVenue.id);
        });

        it("answers with gov.uk's new list", async () => {
          expect(await response.json()).toEqual({ area: 'england_and_wales', upcoming: [SUMMER], later: [] });
        });
      });
    });

    describe('when gov.uk answers the next day with something other than Bank Holidays', () => {
      beforeEach(async () => {
        app.setClock('2026-01-06T12:00:00.000Z');
        app.govUk.answerWith({ message: 'Service unavailable' });
        response = await bankHolidaysOf(ownVenue.id);
      });

      it('responds with 200 and the last copy', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          { area: 'england_and_wales', upcoming: [GOOD_FRIDAY, EASTER_MONDAY, EARLY_MAY], later: [SPRING] },
        ]);
      });
    });
  });

  describe('when a Scottish Venue has more than 3 Bank Holidays in the next 30 days, one of them today', () => {
    beforeEach(async () => {
      app.setClock('2026-12-25T09:00:00.000Z');
      app.govUk.answerWith(
        govUkWith([CHRISTMAS], [CHRISTMAS, BOXING_DAY_SUBSTITUTE, NEW_YEARS_DAY, SECOND_JANUARY, GOOD_FRIDAY_2027]),
      );
      await app.request('PUT', `/api/venues/${ownVenue.id}/bank-holidays`, { as: OWNER, body: { area: 'scotland' } });
      response = await bankHolidaysOf(ownVenue.id);
    });

    it("starts Scotland's list from today until 30 days ahead, and leaves the rest for later", async () => {
      expect(await response.json()).toEqual({
        area: 'scotland',
        upcoming: [CHRISTMAS, BOXING_DAY_SUBSTITUTE, NEW_YEARS_DAY, SECOND_JANUARY],
        later: [GOOD_FRIDAY_2027],
      });
    });
  });

  describe('when a 4th Bank Holiday is 29 days ahead and a 5th is 30 days ahead', () => {
    const onDay29 = { title: 'Day 29', date: '2026-02-03' };
    const onDay30 = { title: 'Day 30', date: '2026-02-04' };

    beforeEach(async () => {
      app.govUk.answerWith(govUkWith([GOOD_FRIDAY, onDay30, onDay29, ...threeSoonerThanThat]));
      response = await bankHolidaysOf(ownVenue.id);
    });

    it('ends the list at 29 days ahead', async () => {
      expect(await response.json()).toEqual({
        area: 'england_and_wales',
        upcoming: [...threeSoonerThanThat, onDay29],
        later: [onDay30, GOOD_FRIDAY],
      });
    });
  });

  describe('when gov.uk has never answered', () => {
    beforeEach(async () => {
      app.govUk.fail();
      response = await bankHolidaysOf(ownVenue.id);
    });

    it('responds with 200 and no Bank Holidays', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { area: 'england_and_wales', upcoming: [], later: [] },
      ]);
    });
  });
});
