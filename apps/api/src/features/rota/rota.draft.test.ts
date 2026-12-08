import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createPublishedRotaFor,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
  moveVenueToPro,
} from '#test/seed.js';
import { Plan } from '#src/generated/prisma/client.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NEXT_WEEK = '2026-01-12';
const THIS_WEEK = '2026-01-05';

function draftPath(venue: { id: string }, weekStart = NEXT_WEEK) {
  return `/api/venues/${venue.id}/rotas/${weekStart}/draft`;
}

describe('POST /api/venues/:venueId/rotas/:weekStart/draft, before drafting starts', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    await moveVenueToPreview(app.db, ownVenue);
    await moveVenueToPreview(app.db, otherVenue);
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(ownVenue), { body: {} });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(otherVenue), { as: OWNER, body: {} });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('asks the model nothing', () => {
      expect(app.answerModel.toolCallRequests).toEqual([]);
    });
  });

  describe("when a member of another venue names that venue's Department", () => {
    beforeEach(async () => {
      const path = `${await firstDepartmentPath(app.db, otherVenue)}/rotas/${NEXT_WEEK}/draft`;
      response = await app.request('POST', path.replace(otherVenue.id, ownVenue.id), { as: OWNER, body: {} });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(ownVenue, '2026-01-13'), { as: OWNER, body: {} });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the instructions are over 1,000 characters', () => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(ownVenue), {
        as: OWNER,
        body: { instructions: 'a'.repeat(1_001) },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the instructions are exactly 1,000 characters', () => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(ownVenue), {
        as: OWNER,
        body: { instructions: 'a'.repeat(1_000) },
      });
      await response.text();
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe.each([
    ['Free', (venue: { id: string }) => app.db.venue.update({ where: { id: venue.id }, data: { plan: Plan.free } })],
    ['Pro', (venue: { id: string }) => moveVenueToPro(app.db, venue)],
  ])('when the Venue is on %s', (_plan, moveVenue) => {
    beforeEach(async () => {
      await moveVenue(ownVenue);
      response = await app.request('POST', draftPath(ownVenue), { as: OWNER, body: {} });
    });

    it('responds with 503 and the draft_unavailable code', async () => {
      expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
    });
  });

  describe('when the Week is Published', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, ownVenue, NEXT_WEEK);
      response = await app.request('POST', draftPath(ownVenue), { as: OWNER, body: {} });
    });

    it('responds with 409 and the rota_already_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
    });

    it('records no draft run', async () => {
      expect(await app.db.draftRun.count()).toBe(0);
    });
  });

  describe.each([
    ['this Week, which has started', THIS_WEEK],
    ['last Week', '2025-12-29'],
  ])('when the Owner drafts %s', (_case, weekStart) => {
    beforeEach(async () => {
      response = await app.request('POST', draftPath(ownVenue, weekStart), { as: OWNER, body: {} });
    });

    it('responds with 409 and the shift_started code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_started' }]);
    });
  });
});

describe('POST /api/venues/:venueId/rotas/:weekStart/draft with no Anthropic API key', () => {
  let app: TestApp;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp({ withAnswerModel: false });
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    await moveVenueToPreview(app.db, venue);
    response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
  });

  afterEach(() => app.close());

  it('responds with 503 and the draft_unavailable code', async () => {
    expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
  });
});
