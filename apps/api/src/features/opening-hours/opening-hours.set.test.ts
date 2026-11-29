import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const DINNER_PAST_MIDNIGHT = { opensAt: '18:00', closesAt: '01:00' };
const ALL_DAY = { opensAt: '11:00', closesAt: '23:00' };

describe('PUT /api/venues/:venueId/opening-hours', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  function openingHoursPath(venue: { id: string }) {
    return `/api/venues/${venue.id}/opening-hours`;
  }

  function setOpeningHours(venue: { id: string }, body: object, as = OWNER) {
    return app.request('PUT', openingHoursPath(venue), { as, body });
  }

  async function periodsOn(venue: { id: string }, weekday: number, as = OWNER) {
    const openingHours = (await (await app.request('GET', openingHoursPath(venue), { as })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === weekday)?.periods;
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', openingHoursPath(ownVenue), {
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await setOpeningHours(otherVenue, { weekdays: [MONDAY], periods: [ALL_DAY] }, OTHER_OWNER);
      response = await setOpeningHours(otherVenue, { weekdays: [MONDAY], periods: [LUNCH] });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Opening Hours unchanged", async () => {
      expect(await periodsOn(otherVenue, MONDAY, OTHER_OWNER)).toEqual([ALL_DAY]);
    });
  });

  describe('when the Owner sets lunch and a dinner past midnight for Monday', () => {
    beforeEach(async () => {
      response = await setOpeningHours(ownVenue, {
        weekdays: [MONDAY],
        periods: [DINNER_PAST_MIDNIGHT, LUNCH],
      });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it("returns the week with Monday's periods in opening order", async () => {
      const { days } = (await response.json()) as { days: { weekday: number; periods: unknown[] }[] };
      expect(days.find((day) => day.weekday === MONDAY)?.periods).toEqual([LUNCH, DINNER_PAST_MIDNIGHT]);
    });

    it('keeps the other days closed', async () => {
      expect(await periodsOn(ownVenue, TUESDAY)).toEqual([]);
    });

    describe('when the Owner then gives Monday different hours', () => {
      beforeEach(async () => {
        await setOpeningHours(ownVenue, { weekdays: [MONDAY], periods: [ALL_DAY] });
      });

      it("replaces Monday's periods", async () => {
        expect(await periodsOn(ownVenue, MONDAY)).toEqual([ALL_DAY]);
      });
    });

    describe('when the Owner then saves Monday with no periods', () => {
      beforeEach(async () => {
        await setOpeningHours(ownVenue, { weekdays: [MONDAY], periods: [] });
      });

      it('closes Monday every week', async () => {
        expect(await periodsOn(ownVenue, MONDAY)).toEqual([]);
      });
    });
  });

  describe('when the Owner copies a day to other days', () => {
    beforeEach(async () => {
      await setOpeningHours(ownVenue, { weekdays: [TUESDAY], periods: [ALL_DAY] });
      response = await setOpeningHours(ownVenue, {
        weekdays: [MONDAY, TUESDAY, WEDNESDAY],
        periods: [LUNCH, DINNER_PAST_MIDNIGHT],
      });
    });

    it('gives every chosen day the same periods', async () => {
      const { days } = (await response.json()) as { days: { weekday: number; periods: unknown[] }[] };
      expect(days.slice(0, 4)).toEqual([
        { weekday: MONDAY, periods: [LUNCH, DINNER_PAST_MIDNIGHT] },
        { weekday: TUESDAY, periods: [LUNCH, DINNER_PAST_MIDNIGHT] },
        { weekday: WEDNESDAY, periods: [LUNCH, DINNER_PAST_MIDNIGHT] },
        { weekday: 4, periods: [] },
      ]);
    });
  });

  describe.each([
    { scenario: 'two periods overlap', body: { weekdays: [MONDAY], periods: [ALL_DAY, LUNCH] } },
    {
      scenario: 'a period past midnight overlaps a later one',
      body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '02:00' }, DINNER_PAST_MIDNIGHT] },
    },
    { scenario: 'a period closes when it opens', body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '12:00' }] } },
    { scenario: 'a time is not on a quarter hour', body: { weekdays: [MONDAY], periods: [{ opensAt: '12:10', closesAt: '15:00' }] } },
    { scenario: 'a time is not a time', body: { weekdays: [MONDAY], periods: [{ opensAt: '25:00', closesAt: '15:00' }] } },
    {
      scenario: 'a day has more than 4 periods',
      body: {
        weekdays: [MONDAY],
        periods: ['08', '10', '12', '14', '16'].map((hour) => ({ opensAt: `${hour}:00`, closesAt: `${hour}:30` })),
      },
    },
    { scenario: 'no weekday is chosen', body: { weekdays: [], periods: [LUNCH] } },
    { scenario: 'a weekday is not Monday to Sunday', body: { weekdays: [8], periods: [LUNCH] } },
    { scenario: 'a weekday is chosen twice', body: { weekdays: [MONDAY, MONDAY], periods: [LUNCH] } },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      await setOpeningHours(ownVenue, { weekdays: [MONDAY], periods: [{ opensAt: '09:00', closesAt: '10:00' }] });
      response = await setOpeningHours(ownVenue, body);
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it("leaves Monday's periods unchanged", async () => {
      expect(await periodsOn(ownVenue, MONDAY)).toEqual([{ opensAt: '09:00', closesAt: '10:00' }]);
    });
  });

  describe('when another request adds a Monday period while the Owner saves Monday', () => {
    let lock: VenueLock;

    beforeEach(async () => {
      lock = await app.holdVenueLock(ownVenue.id);
      const pending = setOpeningHours(ownVenue, { weekdays: [MONDAY], periods: [LUNCH] });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.openingPeriod.create({
          data: {
            venueId: ownVenue.id,
            weekday: MONDAY,
            opensAt: new Date('1970-01-01T18:00:00Z'),
            closesAt: new Date('1970-01-01T23:00:00Z'),
          },
        }),
      );
      response = await pending;
    });

    it("leaves Monday with only the Owner's periods", async () => {
      expect(await periodsOn(ownVenue, MONDAY)).toEqual([LUNCH]);
    });
  });
});
