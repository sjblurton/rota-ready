import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const UNREACHABLE_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:1/postgres';
const USER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };

describe('API error responses', () => {
  let app: TestApp;
  let response: Response;

  afterEach(() => app.close());

  describe('when a route that does not exist is requested', () => {
    beforeEach(async () => {
      app = await startTestApp();
      response = await app.request('GET', '/api/no-such-route');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('carries the not_found code and no server-written message', async () => {
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });

  describe('when a route throws because the database is unreachable', () => {
    beforeEach(async () => {
      app = await startTestApp({ databaseUrl: UNREACHABLE_DATABASE_URL });
      response = await app.request('GET', '/api/me', { as: USER });
    });

    it('responds with 500', () => {
      expect(response.status).toBe(500);
    });

    it('carries only the internal_error code, with no message or stack', async () => {
      expect(await response.json()).toEqual({ code: 'internal_error' });
    });

    it('logs the request at error level, with what failed', async () => {
      await vi.waitFor(() =>
        expect(app.logs()).toMatch(/"level":50,.*"statusCode":500.*"err":\{.*reach database server/),
      );
    });
  });

  describe('when a route throws while the database works', () => {
    beforeEach(async () => {
      app = await startTestApp();
      await createUser(app.db, USER);
      const venue = await createVenueFor(app.db, USER.id, { name: 'The Crown', timeZone: 'Mars/Phobos' });
      const staffMember = await createActiveStaffMember(app.db, venue.id, {
        name: 'Susan Clarke',
        role: 'Bar',
        email: 'susan@example.com',
        phone: null,
      });
      response = await app.request(
        'POST',
        `/api/venues/${venue.id}/staff-members/${staffMember.id}/unavailable-dates`,
        {
          as: USER,
          body: { firstDate: '2026-08-04', lastDate: '2026-08-10' },
        },
      );
      await vi.waitFor(async () => expect(await app.db.errorGroup.count()).toBe(1));
    });

    it('responds with 500', () => {
      expect(response.status).toBe(500);
    });

    it('records one API group for the route, not for the ids in the URL', async () => {
      const groups = await app.db.errorGroup.findMany();
      expect(groups).toMatchObject([
        {
          source: 'api',
          screen: 'POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-dates',
          count: 1,
        },
      ]);
    });

    it('keeps the stack, the version and the server_error kind on the occurrence', async () => {
      const occurrences = await app.db.errorOccurrence.findMany();
      expect(occurrences).toMatchObject([{ kind: 'server_error', appVersion: 'test-version' }]);
      expect(occurrences[0]?.stack).toContain('at ');
    });
  });

  describe('when a route throws for the first time and an Operator is set', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: ['dev@seeded.com'] });
      await createUser(app.db, USER);
      const venue = await createVenueFor(app.db, USER.id, { name: 'The Crown', timeZone: 'Mars/Phobos' });
      const staffMember = await createActiveStaffMember(app.db, venue.id, {
        name: 'Susan Clarke',
        role: 'Bar',
        email: 'susan@example.com',
        phone: null,
      });
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${staffMember.id}/unavailable-dates`, {
        as: USER,
        body: { firstDate: '2026-08-04', lastDate: '2026-08-10' },
      });
      await vi.waitFor(() => expect(app.outbox.sent).toHaveLength(1));
    });

    it('emails the Operator that it came from the API, with the route', () => {
      expect(app.outbox.sent[0]).toMatchObject({ to: 'dev@seeded.com', subject: 'Rota Ready: new error in the API' });
      expect(app.outbox.sent[0]?.text).toContain(
        'POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-dates',
      );
    });

    it('holds no Venue or Staff Member detail', () => {
      expect(app.outbox.sent[0]?.text).not.toMatch(/Susan|Crown|susan@/);
    });
  });

  describe('when a route throws and the error cannot be recorded', () => {
    beforeEach(async () => {
      app = await startTestApp({ databaseUrl: UNREACHABLE_DATABASE_URL });
      response = await app.request('GET', '/api/me', { as: USER });
      await vi.waitFor(() => expect(app.logs()).toContain('Could not record an API error'));
    });

    it('still responds with the internal_error code', async () => {
      expect([response.status, await response.json()]).toEqual([500, { code: 'internal_error' }]);
    });
  });
});
