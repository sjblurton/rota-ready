import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOVEMBER = '2026-11-20T12:00:00.000Z';
const ST_ANDREWS_DAY = { title: 'St Andrew’s Day', date: '2026-11-30' };
const CHRISTMAS = { title: 'Christmas Day', date: '2026-12-25' };
const BOXING_DAY = { title: 'Boxing Day', date: '2026-12-28' };
const NEW_YEARS_DAY = { title: 'New Year’s Day', date: '2027-01-01' };
const ST_PATRICKS_DAY = { title: 'St Patrick’s Day', date: '2027-03-17' };

function division(name: string, events: { title: string; date: string }[]) {
  return { division: name, events: events.map((event) => ({ ...event, notes: '', bunting: true })) };
}

const GOV_UK = {
  'england-and-wales': division('england-and-wales', [CHRISTMAS, BOXING_DAY, NEW_YEARS_DAY]),
  scotland: division('scotland', [ST_ANDREWS_DAY, CHRISTMAS, BOXING_DAY, NEW_YEARS_DAY]),
  'northern-ireland': division('northern-ireland', [CHRISTMAS, BOXING_DAY, NEW_YEARS_DAY, ST_PATRICKS_DAY]),
};

describe('PUT /api/venues/:venueId/bank-holidays', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOVEMBER);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function setArea(venueId: string, body: unknown, as = OWNER) {
    return app.request('PUT', `/api/venues/${venueId}/bank-holidays`, { as, body: body as object });
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', `/api/venues/${ownVenue.id}/bank-holidays`, { body: { area: 'scotland' } });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await setArea(otherVenue.id, { area: 'scotland' });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    describe("when the other venue's Owner looks", () => {
      beforeEach(async () => {
        response = await app.request('GET', `/api/venues/${otherVenue.id}/bank-holidays`, { as: OTHER_OWNER });
      });

      it('still shows England and Wales', async () => {
        expect(await response.json()).toMatchObject({ area: 'england_and_wales' });
      });
    });
  });

  describe('when the Owner chooses Scotland', () => {
    beforeEach(async () => {
      response = await setArea(ownVenue.id, { area: 'scotland' });
    });

    it("responds with 200 and Scotland's upcoming Bank Holidays", async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { area: 'scotland', upcoming: [ST_ANDREWS_DAY, CHRISTMAS, BOXING_DAY], later: [NEW_YEARS_DAY] },
      ]);
    });

    describe('when the Owner looks again', () => {
      beforeEach(async () => {
        response = await app.request('GET', `/api/venues/${ownVenue.id}/bank-holidays`, { as: OWNER });
      });

      it('keeps Scotland', async () => {
        expect(await response.json()).toEqual({
          area: 'scotland',
          upcoming: [ST_ANDREWS_DAY, CHRISTMAS, BOXING_DAY],
          later: [NEW_YEARS_DAY],
        });
      });
    });
  });

  describe('when the Owner chooses Northern Ireland', () => {
    beforeEach(async () => {
      app.setClock('2026-12-30T12:00:00.000Z');
      response = await setArea(ownVenue.id, { area: 'northern_ireland' });
    });

    it("responds with Northern Ireland's upcoming Bank Holidays", async () => {
      expect(await response.json()).toEqual({
        area: 'northern_ireland',
        upcoming: [NEW_YEARS_DAY, ST_PATRICKS_DAY],
        later: [],
      });
    });
  });

  describe.each([
    ['an area outside the UK', { area: 'wales' }],
    ['no area', {}],
  ])('when the Owner sends %s', (_case, body) => {
    beforeEach(async () => {
      response = await setArea(ownVenue.id, body);
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });
});
