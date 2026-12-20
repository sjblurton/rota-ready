import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };

describe('GET /api/operator', () => {
  let app: TestApp;
  let response: Response;

  afterEach(() => app.close());

  describe('when OPERATOR_EMAILS lists the signed-in User', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: ['someone@example.com', OPERATOR.email] });
      await createUser(app.db, OPERATOR);
      response = await app.request('GET', '/api/operator', { as: OPERATOR });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('returns the Operator', async () => {
      expect(await response.json()).toEqual({ email: OPERATOR.email });
    });
  });

  describe('when the email is on the list in other letters', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: [OPERATOR.email] });
      response = await app.request('GET', '/api/operator', { as: { ...OPERATOR, email: 'Operator@Example.com' } });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when an Owner who is not on the list asks', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: [OPERATOR.email] });
      await createUser(app.db, OWNER);
      await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
      response = await app.request('GET', '/api/operator', { as: OWNER });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('carries the not_found code', async () => {
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: [OPERATOR.email] });
      response = await app.request('GET', '/api/operator');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the token is signed with the wrong key', () => {
    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: [OPERATOR.email] });
      response = await app.request('GET', '/api/operator', { token: await app.signTokenWithAnotherKey(OPERATOR) });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when OPERATOR_EMAILS is unset', () => {
    beforeEach(async () => {
      app = await startTestApp();
      await createUser(app.db, OPERATOR);
      response = await app.request('GET', '/api/operator', { as: OPERATOR });
    });

    it('responds with 404, because nobody is the Operator', () => {
      expect(response.status).toBe(404);
    });
  });

  describe("when the Operator asks for an Owner's Venue", () => {
    let venuePath: string;

    beforeEach(async () => {
      app = await startTestApp({ operatorEmails: [OPERATOR.email] });
      await createUser(app.db, OPERATOR);
      await createUser(app.db, OWNER);
      const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
      venuePath = `/api/venues/${venue.id}`;
      response = await app.request('GET', venuePath, { as: OPERATOR });
    });

    it('serves that Venue to its Owner', async () => {
      expect((await app.request('GET', venuePath, { as: OWNER })).status).toBe(200);
    });

    it('responds with 404, because being the Operator gives no Venue access', () => {
      expect(response.status).toBe(404);
    });
  });
});
