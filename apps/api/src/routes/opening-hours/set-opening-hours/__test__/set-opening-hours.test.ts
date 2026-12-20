import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const DINNER_PAST_MIDNIGHT = { opensAt: '18:00', closesAt: '01:00' };
const ALL_DAY = { opensAt: '11:00', closesAt: '23:00' };

describe('PUT /api/venues/:venueId/departments/:departmentId/opening-hours', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  async function openingHoursPath(venueId: string) {
    return `${await firstDepartmentPath(app.db, venueId)}/opening-hours`;
  }

  async function setOpeningHours(venueId: string, body: object, as = OWNER) {
    return app.request('PUT', await openingHoursPath(venueId), { as, body });
  }

  async function periodsOn(venueId: string, weekday: number, as = OWNER) {
    const openingHours = (await (await app.request('GET', await openingHoursPath(venueId), { as })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === weekday)?.periods;
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', await openingHoursPath(ownVenue.id), {
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await setOpeningHours(otherVenue.id, { weekdays: [MONDAY], periods: [ALL_DAY] }, OTHER_OWNER);
      response = await setOpeningHours(otherVenue.id, { weekdays: [MONDAY], periods: [LUNCH] });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Opening Hours unchanged", async () => {
      expect(await periodsOn(otherVenue.id, MONDAY, OTHER_OWNER)).toEqual([ALL_DAY]);
    });
  });

  describe('when the Owner sets lunch and a dinner past midnight for Monday', () => {
    beforeEach(async () => {
      response = await setOpeningHours(ownVenue.id, {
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
      expect(await periodsOn(ownVenue.id, TUESDAY)).toEqual([]);
    });

    describe('when the Owner then gives Monday different hours', () => {
      beforeEach(async () => {
        await setOpeningHours(ownVenue.id, { weekdays: [MONDAY], periods: [ALL_DAY] });
      });

      it("replaces Monday's periods", async () => {
        expect(await periodsOn(ownVenue.id, MONDAY)).toEqual([ALL_DAY]);
      });
    });

    describe('when the Owner then saves Monday with no periods', () => {
      beforeEach(async () => {
        await setOpeningHours(ownVenue.id, { weekdays: [MONDAY], periods: [] });
      });

      it('closes Monday every week', async () => {
        expect(await periodsOn(ownVenue.id, MONDAY)).toEqual([]);
      });
    });
  });

  describe('when the Owner copies a day to other days', () => {
    beforeEach(async () => {
      await setOpeningHours(ownVenue.id, { weekdays: [TUESDAY], periods: [ALL_DAY] });
      response = await setOpeningHours(ownVenue.id, {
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
});
