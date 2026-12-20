import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const AUCKLAND_OWNER = { id: '5b8e2d71-3c4f-4a6b-9d0e-1f2a3b4c5d6e', email: 'auckland@example.com' };
const NOW = '2026-01-05T12:00:00.000Z';
const TODAY = '2026-01-05';
const YESTERDAY = '2026-01-04';
const CHRISTMAS = '2026-12-25';
const NEW_YEARS_EVE = '2026-12-31';
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const PARTY_PAST_MIDNIGHT = { opensAt: '19:00', closesAt: '02:00' };

describe('POST /api/venues/:venueId/special-days', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function specialDaysPath(venueId: string) {
    return `/api/venues/${venueId}/special-days`;
  }

  function addSpecialDay(venueId: string, body: object, as = OWNER) {
    return app.request('POST', specialDaysPath(venueId), { as, body });
  }

  async function specialDaysOf(venueId: string, as = OWNER) {
    return (await app.request('GET', specialDaysPath(venueId), { as })).json();
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', specialDaysPath(ownVenue.id), {
        body: { date: CHRISTMAS, note: null, periods: [] },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('adds nothing to the other venue', async () => {
      expect(await specialDaysOf(otherVenue.id, OTHER_OWNER)).toEqual([]);
    });
  });

  describe('when the Owner closes Christmas Day, with a note', () => {
    beforeEach(async () => {
      response = await addSpecialDay(ownVenue.id, { date: CHRISTMAS, note: ' Christmas Day ', periods: [] });
    });

    it('responds with 201 and the closed Special Day, its note trimmed', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          date: CHRISTMAS,
          note: 'Christmas Day',
          periods: [],
          departments: [],
          repeatsEveryYear: false,
          followsBankHoliday: null,
        },
      ]);
    });

    it('lists it', async () => {
      expect(await specialDaysOf(ownVenue.id)).toEqual([
        {
          id: expect.any(String),
          date: CHRISTMAS,
          note: 'Christmas Day',
          periods: [],
          departments: [],
          repeatsEveryYear: false,
          followsBankHoliday: null,
        },
      ]);
    });

    describe('when the Owner adds another Special Day on Christmas Day', () => {
      beforeEach(async () => {
        response = await addSpecialDay(ownVenue.id, { date: CHRISTMAS, note: null, periods: [LUNCH] });
      });

      it('responds with 409 and the special_day_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_taken' }]);
      });

      it('keeps the first one', async () => {
        expect(await specialDaysOf(ownVenue.id)).toEqual([expect.objectContaining({ periods: [] })]);
      });
    });

    describe('when another venue closes Christmas Day too', () => {
      beforeEach(async () => {
        response = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] }, OTHER_OWNER);
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });
  });

  describe("when the Owner gives New Year's Eve a party past midnight and lunch, out of order, with a blank note", () => {
    beforeEach(async () => {
      response = await addSpecialDay(ownVenue.id, {
        date: NEW_YEARS_EVE,
        note: ' '.repeat(3),
        periods: [PARTY_PAST_MIDNIGHT, LUNCH],
      });
    });

    it('responds with 201, the periods in opening order and no note', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          date: NEW_YEARS_EVE,
          note: null,
          periods: [LUNCH, PARTY_PAST_MIDNIGHT],
          departments: [],
          repeatsEveryYear: false,
          followsBankHoliday: null,
        },
      ]);
    });
  });

  describe('when the date is today', () => {
    beforeEach(async () => {
      response = await addSpecialDay(ownVenue.id, { date: TODAY, note: null, periods: [] });
    });

    it('responds with 201', () => {
      expect(response.status).toBe(201);
    });
  });

  describe('when the date has passed', () => {
    beforeEach(async () => {
      response = await addSpecialDay(ownVenue.id, { date: YESTERDAY, note: null, periods: [] });
    });

    it('responds with 409 and the special_day_past code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
    });
  });

  describe("when the date is today in London but has passed in the Venue's time zone", () => {
    let aucklandVenue: { id: string };

    beforeEach(async () => {
      await createUser(app.db, AUCKLAND_OWNER);
      aucklandVenue = await createVenueFor(app.db, AUCKLAND_OWNER.id, {
        name: 'The Kiwi',
        timeZone: 'Pacific/Auckland',
      });
      app.setClock('2026-01-05T20:00:00.000Z');
      response = await addSpecialDay(aucklandVenue.id, { date: TODAY, note: null, periods: [] }, AUCKLAND_OWNER);
    });

    it('responds with 409 and the special_day_past code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
    });
  });

  describe.each([
    { scenario: 'the date is missing', body: { note: null, periods: [] } },
    { scenario: 'the date does not exist', body: { date: '2026-02-30', note: null, periods: [] } },
    { scenario: 'the note is over 100 characters', body: { date: CHRISTMAS, note: 'x'.repeat(101), periods: [] } },
    {
      scenario: 'two periods overlap',
      body: { date: CHRISTMAS, note: null, periods: [LUNCH, { opensAt: '14:00', closesAt: '16:00' }] },
    },
    {
      scenario: 'a period opens and closes at the same time',
      body: { date: CHRISTMAS, note: null, periods: [{ opensAt: '12:00', closesAt: '12:00' }] },
    },
    {
      scenario: 'a time is not on a quarter hour',
      body: { date: CHRISTMAS, note: null, periods: [{ opensAt: '12:10', closesAt: '15:00' }] },
    },
    {
      scenario: 'there are more than 4 periods',
      body: {
        date: CHRISTMAS,
        note: null,
        periods: ['08', '10', '12', '14', '16'].map((hour) => ({ opensAt: `${hour}:00`, closesAt: `${hour}:30` })),
      },
    },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await addSpecialDay(ownVenue.id, body);
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('adds nothing', async () => {
      expect(await specialDaysOf(ownVenue.id)).toEqual([]);
    });
  });
});
