import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe("PATCH /api/venues/:venueId/departments/:departmentId with a Close-down Time", () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let otherMain: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Kitchen', closeDownMinutes: 60 });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', firstDepartment: 'Main', closeDownMinutes: 60 });
    kitchen = await firstDepartmentOf(app.db, ownVenue);
    bar = await createDepartment(app.db, ownVenue, 'Bar', { closeDownMinutes: 60 });
    otherMain = await firstDepartmentOf(app.db, otherVenue);
  });

  afterEach(() => app.close());

  function departmentPath(venue: { id: string }, department: { id: string }) {
    return `/api/venues/${venue.id}/departments/${department.id}`;
  }

  async function closeDownOf(venue: { id: string }, as = OWNER) {
    const departments = (await (await app.request('GET', `/api/venues/${venue.id}/departments`, { as })).json()) as {
      name: string;
      closeDownMinutes: number;
    }[];
    return Object.fromEntries(departments.map(({ name, closeDownMinutes }) => [name, closeDownMinutes]));
  }

  async function venueCloseDownOf(venue: { id: string }) {
    const body = (await (await app.request('GET', `/api/venues/${venue.id}`, { as: OWNER })).json()) as {
      closeDownMinutes: number;
    };
    return body.closeDownMinutes;
  }

  describe('when a member of another venue changes it', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath(otherVenue, otherMain), {
        as: OWNER,
        body: { closeDownMinutes: 15 },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Close-down Time unchanged", async () => {
      expect(await closeDownOf(otherVenue, OTHER_OWNER)).toEqual({ Main: 60 });
    });
  });

  describe("when the Owner gives the Bar 30 minutes", () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath(ownVenue, bar), {
        as: OWNER,
        body: { closeDownMinutes: 30 },
      });
    });

    it('responds with 200 and the Bar, name unchanged', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: bar.id, name: 'Bar', closeDownMinutes: 30 },
      ]);
    });

    it("changes only the Bar's Close-down Time", async () => {
      expect(await closeDownOf(ownVenue)).toEqual({ Kitchen: 60, Bar: 30 });
    });
  });

  describe("when the Owner gives the Kitchen, the first Department, 45 minutes", () => {
    beforeEach(async () => {
      await app.request('PATCH', departmentPath(ownVenue, kitchen), { as: OWNER, body: { closeDownMinutes: 45 } });
    });

    it("shows it as the Venue's Close-down Time to the web app from before Department hours", async () => {
      expect(await venueCloseDownOf(ownVenue)).toBe(45);
    });
  });

  describe("when the web app from before Department hours changes the Venue's Close-down Time", () => {
    beforeEach(async () => {
      await app.request('PATCH', `/api/venues/${ownVenue.id}`, { as: OWNER, body: { closeDownMinutes: 20 } });
    });

    it('changes the first Department only', async () => {
      expect(await closeDownOf(ownVenue)).toEqual({ Kitchen: 20, Bar: 60 });
    });
  });

  describe.each([
    { scenario: 'it is negative', closeDownMinutes: -1 },
    { scenario: 'it is over 240 minutes', closeDownMinutes: 241 },
    { scenario: 'it is not whole minutes', closeDownMinutes: 1.5 },
  ])('when $scenario', ({ closeDownMinutes }) => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath(ownVenue, bar), { as: OWNER, body: { closeDownMinutes } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the body has neither a name nor a Close-down Time', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath(ownVenue, bar), { as: OWNER, body: {} });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });
});
