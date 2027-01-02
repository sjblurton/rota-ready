import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const LAST_YEAR = '2025-06-01T12:00:00.000Z';
const NOW = '2026-01-05T12:00:00.000Z';
const LAST_CHRISTMAS = '2025-12-25';
const TODAY = '2026-01-05';
const CHRISTMAS = '2026-12-25';
const NEW_YEARS_EVE = '2026-12-31';
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const PARTY_PAST_MIDNIGHT = { opensAt: '19:00', closesAt: '02:00' };

function govUkWithChristmasDays(dates: string[]) {
  const division = { events: dates.map((date) => ({ title: 'Christmas Day', date })) };
  return { 'england-and-wales': division, scotland: division, 'northern-ireland': division };
}

function specialDaysPath(venueId: string) {
  return `/api/venues/${venueId}/special-days`;
}

describe('GET /api/venues/:venueId/special-days', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function addSpecialDay(venueId: string, body: object, as = OWNER) {
    return app.request('POST', specialDaysPath(venueId), { as, body });
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', specialDaysPath(ownVenue.id));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      app.setClock(NOW);
      await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: 'Christmas Day', periods: [] }, OTHER_OWNER);
      response = await app.request('GET', specialDaysPath(otherVenue.id), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Venue has no Special Days', () => {
    beforeEach(async () => {
      response = await app.request('GET', specialDaysPath(ownVenue.id), { as: OWNER });
    });

    it('responds with 200 and an empty list', async () => {
      expect([response.status, await response.json()]).toEqual([200, []]);
    });
  });

  describe('when the Venue has Special Days last year, today and later, and another venue has one', () => {
    beforeEach(async () => {
      app.setClock(LAST_YEAR);
      await addSpecialDay(ownVenue.id, { date: LAST_CHRISTMAS, note: 'Christmas Day', periods: [] });
      app.setClock(NOW);
      await addSpecialDay(ownVenue.id, { date: NEW_YEARS_EVE, note: 'Party', periods: [PARTY_PAST_MIDNIGHT, LUNCH] });
      await addSpecialDay(ownVenue.id, { date: TODAY, note: null, periods: [] });
      await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: 'Christmas Day', periods: [] }, OTHER_OWNER);
      response = await app.request('GET', specialDaysPath(ownVenue.id), { as: OWNER });
    });

    it("responds with today's and later ones in date order, each with its periods in opening order", async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [
          {
            id: expect.any(String),
            date: TODAY,
            note: null,
            periods: [],
            departments: [],
            repeatsEveryYear: false,
            followsBankHoliday: null,
          },
          {
            id: expect.any(String),
            date: NEW_YEARS_EVE,
            note: 'Party',
            periods: [LUNCH, PARTY_PAST_MIDNIGHT],
            departments: [],
            repeatsEveryYear: false,
            followsBankHoliday: null,
          },
        ],
      ]);
    });

    it("keeps last year's Special Day", async () => {
      expect(await app.db.specialDay.count({ where: { venueId: ownVenue.id } })).toBe(3);
    });
  });

  describe('when yearly Special Days were first set before today, and one is changed for one year', () => {
    beforeEach(async () => {
      app.setClock('2025-01-01T12:00:00.000Z');
      await addSpecialDay(ownVenue.id, { date: '2025-01-05', note: 'Founders', periods: [], repeatsEveryYear: true });
      await addSpecialDay(ownVenue.id, { date: '2025-03-01', note: 'St David', periods: [], repeatsEveryYear: true });
      await addSpecialDay(ownVenue.id, {
        date: LAST_CHRISTMAS,
        note: 'Christmas',
        periods: [],
        repeatsEveryYear: true,
      });
      app.setClock(NOW);
      await addSpecialDay(ownVenue.id, { date: '2026-02-14', note: 'Valentine', periods: [LUNCH] });
      await addSpecialDay(ownVenue.id, { date: CHRISTMAS, note: 'Open this Christmas', periods: [LUNCH] });
      response = await app.request('GET', specialDaysPath(ownVenue.id), { as: OWNER });
    });

    it('lists each on its next date, today included, in order of those dates', async () => {
      expect(await response.json()).toMatchObject([
        { date: TODAY, note: 'Founders' },
        { date: '2026-02-14', note: 'Valentine' },
        { date: '2026-03-01', note: 'St David' },
        { date: CHRISTMAS, note: 'Open this Christmas' },
        { date: '2027-12-25', note: 'Christmas' },
      ]);
    });
  });

  describe('when a Special Day follows Christmas Day and no copy of the Bank Holidays is held', () => {
    beforeEach(async () => {
      app.govUk.answerWith(govUkWithChristmasDays([LAST_CHRISTMAS, CHRISTMAS]));
      app.setClock(LAST_YEAR);
      await app.request('GET', `/api/venues/${ownVenue.id}/bank-holidays`, { as: OWNER });
      await addSpecialDay(ownVenue.id, {
        date: LAST_CHRISTMAS,
        note: 'Christmas',
        periods: [],
        repeatsEveryYear: true,
        followsBankHoliday: true,
      });
      await app.db.bankHolidayCopy.deleteMany();
      app.setClock(NOW);
      response = await app.request('GET', specialDaysPath(ownVenue.id), { as: OWNER });
    });

    it('lists it on its next date', async () => {
      expect(await response.json()).toMatchObject([{ date: CHRISTMAS, note: 'Christmas' }]);
    });
  });
});
