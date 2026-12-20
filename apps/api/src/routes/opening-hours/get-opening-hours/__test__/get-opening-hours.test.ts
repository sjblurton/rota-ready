import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const FRIDAY = 5;

describe('GET /api/venues/:venueId/departments/:departmentId/opening-hours', () => {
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

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', await openingHoursPath(ownVenue.id));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('GET', await openingHoursPath(otherVenue.id), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Venue has no Opening Hours yet', () => {
    beforeEach(async () => {
      response = await app.request('GET', await openingHoursPath(ownVenue.id), { as: OWNER });
    });

    it('responds with Monday to Sunday, each closed', async () => {
      expect(await response.json()).toEqual({
        days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, periods: [] })),
      });
    });
  });

  describe('when the Venue opens on Friday until after midnight', () => {
    beforeEach(async () => {
      await app.request('PUT', await openingHoursPath(ownVenue.id), {
        as: OWNER,
        body: { weekdays: [FRIDAY], periods: [{ opensAt: '17:00', closesAt: '02:30' }] },
      });
      await app.request('PUT', await openingHoursPath(otherVenue.id), {
        as: OTHER_OWNER,
        body: { weekdays: [FRIDAY], periods: [{ opensAt: '09:00', closesAt: '17:00' }] },
      });
      response = await app.request('GET', await openingHoursPath(ownVenue.id), { as: OWNER });
    });

    it("lists Friday's period on Friday, the day it starts", async () => {
      const { days } = (await response.json()) as { days: { weekday: number; periods: unknown[] }[] };
      expect(days.filter((day) => day.periods.length > 0)).toEqual([
        { weekday: FRIDAY, periods: [{ opensAt: '17:00', closesAt: '02:30' }] },
      ]);
    });
  });
});
