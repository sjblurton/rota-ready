import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f', email: 'other@example.com' };
const THIS_MONDAY = '2026-11-16';
const LATE_PERIODS = [{ opensAt: '12:00', closesAt: '01:00' }];

describe('Special Days with their own hours per Department: what is refused', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };

  function venuePath(path: string) {
    return `/api/venues/${venue.id}${path}`;
  }

  function addSpecialDay(body: object) {
    return app.request('POST', venuePath('/special-days'), {
      as: OWNER,
      body: { date: THIS_MONDAY, note: null, periods: LATE_PERIODS, ...body },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-10T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
  });

  afterEach(() => app.close());

  describe("when the Owner gives a Department its own hours but doesn't choose any", () => {
    beforeEach(async () => {
      response = await addSpecialDay({ departments: [{ departmentId: kitchen.id, hours: 'open', periods: [] }] });
    });

    it('refuses it', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the Owner names the same Department twice', () => {
    beforeEach(async () => {
      response = await addSpecialDay({
        departments: [
          { departmentId: kitchen.id, hours: 'closed' },
          { departmentId: kitchen.id, hours: 'usual' },
        ],
      });
    });

    it('refuses it', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the Owner names a Department of another Venue', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const otherKitchen = await firstDepartmentOf(app.db, otherVenue.id);
      response = await addSpecialDay({ departments: [{ departmentId: otherKitchen.id, hours: 'closed' }] });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('adds no Special Day', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([]);
    });
  });

  describe('when the Owner edits a Special Day to name a Department of another Venue', () => {
    beforeEach(async () => {
      const added = (await (await addSpecialDay({ departments: [] })).json()) as { id: string };
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const otherKitchen = await firstDepartmentOf(app.db, otherVenue.id);
      response = await app.request('PUT', venuePath(`/special-days/${added.id}`), {
        as: OWNER,
        body: {
          date: THIS_MONDAY,
          note: null,
          periods: [],
          departments: [{ departmentId: otherKitchen.id, hours: 'usual' }],
        },
      });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the Special Day as it was', async () => {
      const list = await (await app.request('GET', venuePath('/special-days'), { as: OWNER })).json();
      expect(list).toEqual([expect.objectContaining({ periods: LATE_PERIODS, departments: [] })]);
    });
  });
});
