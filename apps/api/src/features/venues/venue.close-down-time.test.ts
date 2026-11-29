import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe("PATCH /api/venues/:venueId with the Venue's Close-down Time", () => {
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

  async function venueAfterwards(venue: { id: string }, as = OWNER) {
    return (await (await app.request('GET', `/api/venues/${venue.id}`, { as })).json()) as {
      name: string;
      closeDownMinutes: number;
    };
  }

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', `/api/venues/${otherVenue.id}`, {
        as: OWNER,
        body: { closeDownMinutes: 30 },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other Venue's Close-down Time at 60", async () => {
      expect((await venueAfterwards(otherVenue, OTHER_OWNER)).closeDownMinutes).toBe(60);
    });
  });

  describe('when the Owner sets it to 45 minutes', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', `/api/venues/${ownVenue.id}`, {
        as: OWNER,
        body: { closeDownMinutes: 45 },
      });
    });

    it('returns the Venue with the new Close-down Time', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ name: 'The Crown', closeDownMinutes: 45 }),
      ]);
    });

    it('keeps it for the next request', async () => {
      expect((await venueAfterwards(ownVenue)).closeDownMinutes).toBe(45);
    });

    describe('when the Owner then renames the Venue', () => {
      beforeEach(async () => {
        await app.request('PATCH', `/api/venues/${ownVenue.id}`, {
          as: OWNER,
          body: { name: 'The Rose & Crown' },
        });
      });

      it('keeps the Close-down Time', async () => {
        expect(await venueAfterwards(ownVenue)).toMatchObject({
          name: 'The Rose & Crown',
          closeDownMinutes: 45,
        });
      });
    });
  });

  describe('when the Owner sets it to 0 minutes', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', `/api/venues/${ownVenue.id}`, {
        as: OWNER,
        body: { closeDownMinutes: 0 },
      });
    });

    it('saves it', async () => {
      expect((await venueAfterwards(ownVenue)).closeDownMinutes).toBe(0);
    });
  });

  describe.each([
    { scenario: 'it is not whole minutes', body: { closeDownMinutes: 1.5 } },
    { scenario: 'it is text', body: { closeDownMinutes: '30' } },
    { scenario: 'it is negative', body: { closeDownMinutes: -1 } },
    { scenario: 'it is over 240 minutes', body: { closeDownMinutes: 241 } },
    { scenario: 'nothing is sent to change', body: {} },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('PATCH', `/api/venues/${ownVenue.id}`, { as: OWNER, body });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('keeps the Close-down Time at 60', async () => {
      expect((await venueAfterwards(ownVenue)).closeDownMinutes).toBe(60);
    });
  });
});
