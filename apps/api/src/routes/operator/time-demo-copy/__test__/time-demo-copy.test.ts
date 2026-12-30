import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser } from '#test/seed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const PATH = '/api/operator/demo-timing';

allowSlowHooks();

describe('POST /api/operator/demo-timing', () => {
  let app: TestApp;
  let response: Response;

  async function rowCounts() {
    return {
      venues: await app.db.venue.count(),
      users: await app.db.user.count(),
      staffMembers: await app.db.staffMember.count(),
      shifts: await app.db.shift.count(),
    };
  }

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
  });

  afterEach(() => app.close());

  describe('when the Operator asks until the demo restaurant is built', () => {
    let firstAnswer: unknown;
    let lastAnswer: unknown;
    let built: Awaited<ReturnType<typeof rowCounts>>;

    beforeEach(async () => {
      firstAnswer = await (await app.request('POST', PATH, { as: OPERATOR })).json();
      await vi.waitFor(async () => expect((await app.db.demoTemplate.findFirst())?.venueId).toBeTruthy(), {
        timeout: 60_000,
        interval: 200,
      });
      built = await rowCounts();
      lastAnswer = await (await app.request('POST', PATH, { as: OPERATOR })).json();
    });

    it('says it is preparing, then times a copy that leaves nothing behind', async () => {
      expect(firstAnswer).toEqual({ status: 'preparing' });
      expect(lastAnswer).toEqual({ status: 'timed', buildMs: expect.any(Number), copyMs: expect.any(Number) });
      expect(await rowCounts()).toEqual(built);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('POST', PATH, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });

    it('builds nothing', async () => {
      expect(await app.db.demoTemplate.count()).toBe(0);
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', PATH);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
