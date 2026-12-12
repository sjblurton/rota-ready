import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MONDAY = 1;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const DINNER_PAST_MIDNIGHT = { opensAt: '18:00', closesAt: '01:00' };
const ALL_DAY = { opensAt: '11:00', closesAt: '23:00' };

describe('PUT /api/venues/:venueId/departments/:departmentId/opening-hours with invalid hours', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown' });
  });

  afterEach(() => app.close());

  async function openingHoursPath(venue: { id: string }) {
    return `${await firstDepartmentPath(app.db, venue)}/opening-hours`;
  }

  async function setOpeningHours(venue: { id: string }, body: object, as = OWNER) {
    return app.request('PUT', await openingHoursPath(venue), { as, body });
  }

  async function periodsOn(venue: { id: string }, weekday: number, as = OWNER) {
    const openingHours = (await (await app.request('GET', await openingHoursPath(venue), { as })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === weekday)?.periods;
  }

  describe.each([
    { scenario: 'two periods overlap', body: { weekdays: [MONDAY], periods: [ALL_DAY, LUNCH] } },
    {
      scenario: 'a period past midnight overlaps a later one',
      body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '02:00' }, DINNER_PAST_MIDNIGHT] },
    },
    {
      scenario: 'a period closes when it opens',
      body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '12:00' }] },
    },
    {
      scenario: 'a time is not on a quarter hour',
      body: { weekdays: [MONDAY], periods: [{ opensAt: '12:10', closesAt: '15:00' }] },
    },
    {
      scenario: 'a time is not a time',
      body: { weekdays: [MONDAY], periods: [{ opensAt: '25:00', closesAt: '15:00' }] },
    },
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
});
