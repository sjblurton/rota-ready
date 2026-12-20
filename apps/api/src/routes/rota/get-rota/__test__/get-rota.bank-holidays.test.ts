import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-11-20T12:00:00.000Z';
const ST_ANDREWS_WEEK = '2026-11-30';
const ST_ANDREWS_DAY = { title: 'St Andrew’s Day', date: '2026-11-30' };
const CHRISTMAS_WEEK = '2026-12-21';
const CHRISTMAS = { title: 'Christmas Day', date: '2026-12-25' };
const BOXING_DAY = { title: 'Boxing Day', date: '2026-12-28' };
const LAST_CHRISTMAS_WEEK = '2025-12-22';
const LAST_CHRISTMAS = { title: 'Christmas Day', date: '2025-12-25' };
const LAST_BOXING_DAY = { title: 'Boxing Day', date: '2025-12-26' };

function division(name: string, events: { title: string; date: string }[]) {
  return { division: name, events: events.map((event) => ({ ...event, notes: '', bunting: true })) };
}

const GOV_UK = {
  'england-and-wales': division('england-and-wales', [LAST_CHRISTMAS, LAST_BOXING_DAY, CHRISTMAS, BOXING_DAY]),
  scotland: division('scotland', [LAST_CHRISTMAS, LAST_BOXING_DAY, ST_ANDREWS_DAY, CHRISTMAS, BOXING_DAY]),
  'northern-ireland': division('northern-ireland', [LAST_CHRISTMAS, LAST_BOXING_DAY, CHRISTMAS, BOXING_DAY]),
};

describe('GET a Rota in a Week with Bank Holidays', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  async function rotaOf(weekStart: string) {
    return app.request('GET', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${weekStart}`, { as: OWNER });
  }

  describe('when the Owner opens Christmas week', () => {
    beforeEach(async () => {
      response = await rotaOf(CHRISTMAS_WEEK);
    });

    it("lists only that Week's Bank Holidays, with no closed days", async () => {
      expect(await response.json()).toMatchObject({ closedDates: [], bankHolidays: [CHRISTMAS] });
    });
  });

  describe("when the Owner opens last year's Christmas week", () => {
    beforeEach(async () => {
      response = await rotaOf(LAST_CHRISTMAS_WEEK);
    });

    it('lists its Bank Holidays too', async () => {
      expect(await response.json()).toMatchObject({ bankHolidays: [LAST_CHRISTMAS, LAST_BOXING_DAY] });
    });
  });

  describe("when the Owner opens St Andrew's week in England", () => {
    beforeEach(async () => {
      response = await rotaOf(ST_ANDREWS_WEEK);
    });

    it('lists no Bank Holidays', async () => {
      expect(await response.json()).toMatchObject({ bankHolidays: [] });
    });
  });

  describe("when the Owner has chosen Scotland and opens St Andrew's week", () => {
    beforeEach(async () => {
      await app.request('PUT', `/api/venues/${ownVenue.id}/bank-holidays`, { as: OWNER, body: { area: 'scotland' } });
      response = await rotaOf(ST_ANDREWS_WEEK);
    });

    it("lists St Andrew's Day", async () => {
      expect(await response.json()).toMatchObject({ bankHolidays: [ST_ANDREWS_DAY] });
    });
  });

  describe('when gov.uk has never answered', () => {
    beforeEach(async () => {
      app.govUk.fail();
      response = await rotaOf(CHRISTMAS_WEEK);
    });

    it('still opens the Rota, with no Bank Holidays', async () => {
      expect([response.status, await response.json()]).toEqual([200, expect.objectContaining({ bankHolidays: [] })]);
    });
  });
});
