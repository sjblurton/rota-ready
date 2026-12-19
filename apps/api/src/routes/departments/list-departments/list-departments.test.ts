import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe('GET /api/venues/:venueId/departments', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Main' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main' });
  });

  afterEach(() => app.close());

  function departmentsPath(venueId: string) {
    return `/api/venues/${venueId}/departments`;
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', departmentsPath(ownVenue.id));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('GET', departmentsPath(otherVenue.id), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Venue has Departments, one archived, and another venue has its own', () => {
    let main: { id: string };
    let bar: { id: string };
    let kitchen: { id: string };

    beforeEach(async () => {
      main = await firstDepartmentOf(app.db, ownVenue.id);
      bar = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
      await createDepartment(app.db, {
        venueId: ownVenue.id,
        name: 'Terrace',
        archivedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
      kitchen = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Kitchen' });
      await createDepartment(app.db, { venueId: otherVenue.id, name: 'Cellar' });
      response = await app.request('GET', departmentsPath(ownVenue.id), { as: OWNER });
    });

    it('returns only the Departments not archived, oldest first', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [
          { id: main.id, name: 'Main', closeDownMinutes: expect.any(Number) },
          { id: bar.id, name: 'Bar', closeDownMinutes: expect.any(Number) },
          { id: kitchen.id, name: 'Kitchen', closeDownMinutes: expect.any(Number) },
        ],
      ]);
    });
  });
});
