import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const LAST_YEAR = '2025-06-01T12:00:00.000Z';
const NOW = '2026-01-05T12:00:00.000Z';
const LAST_CHRISTMAS = '2025-12-25';
const CHRISTMAS = '2026-12-25';
const NEW_YEARS_EVE = '2026-12-31';

interface SpecialDay {
  id: string;
}

describe('DELETE /api/venues/:venueId/special-days/:specialDayId', () => {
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

  type RemoveSpecialDayArguments = { venueId: string; specialDayId: string; as?: { id: string; email: string } };

  function removeSpecialDay({ venueId, specialDayId, as = OWNER }: RemoveSpecialDayArguments) {
    return app.request('DELETE', specialDayPath({ venueId, specialDayId }), { as });
  }

  async function specialDatesOf(venueId: string, as = OWNER) {
    const list = (await (await app.request('GET', specialDaysPath(venueId), { as })).json()) as { date: string }[];
    return list.map(({ date }) => date);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('DELETE', specialDayPath({ venueId: ownVenue.id, specialDayId: christmas.id }));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let anchorChristmas: SpecialDay;

    beforeEach(async () => {
      anchorChristmas = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] }, OTHER_OWNER);
      response = await removeSpecialDay({ venueId: otherVenue.id, specialDayId: anchorChristmas.id });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("keeps the other venue's Special Day", async () => {
      expect(await specialDatesOf(otherVenue.id, OTHER_OWNER)).toEqual([CHRISTMAS]);
    });
  });

  describe("when the Owner removes another venue's Special Day through their own venue", () => {
    let anchorChristmas: SpecialDay;

    beforeEach(async () => {
      anchorChristmas = await addSpecialDay(otherVenue.id, { date: CHRISTMAS, note: null, periods: [] }, OTHER_OWNER);
      response = await removeSpecialDay({ venueId: ownVenue.id, specialDayId: anchorChristmas.id });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("keeps the other venue's Special Day", async () => {
      expect(await specialDatesOf(otherVenue.id, OTHER_OWNER)).toEqual([CHRISTMAS]);
    });
  });

  describe('when the Special Day id is not a uuid', () => {
    beforeEach(async () => {
      response = await removeSpecialDay({ venueId: ownVenue.id, specialDayId: 'christmas' });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner removes Christmas Day and keeps another Special Day', () => {
    beforeEach(async () => {
      await addSpecialDay(ownVenue.id, { date: NEW_YEARS_EVE, note: null, periods: [] });
      response = await removeSpecialDay({ venueId: ownVenue.id, specialDayId: christmas.id });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only the other Special Day', async () => {
      expect(await specialDatesOf(ownVenue.id)).toEqual([NEW_YEARS_EVE]);
    });

    describe('when the Owner removes it again', () => {
      beforeEach(async () => {
        response = await removeSpecialDay({ venueId: ownVenue.id, specialDayId: christmas.id });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });

  describe('when the Special Day has passed', () => {
    let lastChristmas: SpecialDay;

    beforeEach(async () => {
      app.setClock(LAST_YEAR);
      lastChristmas = await addSpecialDay(ownVenue.id, { date: LAST_CHRISTMAS, note: null, periods: [] });
      app.setClock(NOW);
      response = await removeSpecialDay({ venueId: ownVenue.id, specialDayId: lastChristmas.id });
    });

    it('responds with 409 and the special_day_past code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_past' }]);
    });

    it('keeps it', async () => {
      expect(await app.db.specialDay.count({ where: { id: lastChristmas.id } })).toBe(1);
    });
  });
});
