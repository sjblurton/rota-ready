import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-11-20T12:00:00.000Z';
const WEEK = '2026-11-30';
const MONDAY = '2026-11-30';
const TUESDAY = '2026-12-01';
const WEDNESDAY = '2026-12-02';
const THURSDAY = '2026-12-03';
const USUAL = { opensAt: '11:00', closesAt: '23:00' };
const LATE = { opensAt: '11:00', closesAt: '01:00' };

describe('GET a Rota in a Week with Special Days', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let departmentPath: string;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    departmentPath = await firstDepartmentPath(app.db, ownVenue.id);
    await app.request('PUT', `${departmentPath}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [1, 2, 3, 4], periods: [USUAL] },
    });
  });

  afterEach(() => app.close());

  async function addSpecialDay(body: object) {
    await app.request('POST', `/api/venues/${ownVenue.id}/special-days`, { as: OWNER, body });
  }

  describe('when the Week has Special Days with later, closed and usual hours', () => {
    beforeEach(async () => {
      await addSpecialDay({ date: MONDAY, note: 'Quiz night', periods: [LATE] });
      await addSpecialDay({ date: TUESDAY, note: null, periods: [] });
      await addSpecialDay({ date: WEDNESDAY, note: 'Staff party', periods: [USUAL] });
      response = await app.request('GET', `${departmentPath}/rotas/${WEEK}`, { as: OWNER });
    });

    it('names each one, with the times only where they differ from the usual week', async () => {
      expect(await response.json()).toMatchObject({
        specialDays: [
          { date: MONDAY, name: 'Quiz night', changedPeriods: [LATE] },
          { date: TUESDAY, name: null, changedPeriods: [] },
          { date: WEDNESDAY, name: 'Staff party', changedPeriods: [] },
        ],
        closedDates: expect.not.arrayContaining([THURSDAY]),
      });
    });
  });
});
