import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OPERATOR = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'operator@example.com' };
const OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'owner@example.com' };
const OWNER_2 = { id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', email: 'owner2@example.com' };

type OccurrenceArguments = { groupId: string; venueId: string | null; occurredAt: string };

function occurrence({ groupId, venueId, occurredAt }: OccurrenceArguments) {
  return {
    groupId,
    kind: 'crash' as const,
    stack: '',
    appVersion: 'v1',
    browser: 'Chrome 1',
    venueId,
    occurredAt: new Date(occurredAt),
  };
}

describe('GET /api/operator/venues/{venueId}/errors', () => {
  let app: TestApp;
  let response: Response;
  let crown: { id: string };

  beforeEach(async () => {
    app = await startTestApp({ operatorEmails: [OPERATOR.email] });
    await createUser(app.db, OPERATOR);
    await createUser(app.db, OWNER);
    await createUser(app.db, OWNER_2);
    crown = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    const anchor = await createVenueFor(app.db, OWNER_2.id, { name: 'The Anchor' });
    const shared = await app.db.errorGroup.create({
      data: {
        source: 'browser',
        message: 'Shared error',
        screen: '/a',
        count: 3,
        firstSeenAt: new Date('2026-12-01T09:00:00Z'),
        lastSeenAt: new Date('2026-12-05T09:00:00Z'),
      },
    });
    const anchorOnly = await app.db.errorGroup.create({
      data: {
        source: 'browser',
        message: 'Anchor only',
        screen: '/b',
        firstSeenAt: new Date('2026-12-04T09:00:00Z'),
        lastSeenAt: new Date('2026-12-04T09:00:00Z'),
      },
    });
    await app.db.errorOccurrence.createMany({
      data: [
        occurrence({ groupId: shared.id, venueId: crown.id, occurredAt: '2026-12-01T09:00:00Z' }),
        occurrence({ groupId: shared.id, venueId: anchor.id, occurredAt: '2026-12-03T09:00:00Z' }),
        occurrence({ groupId: shared.id, venueId: crown.id, occurredAt: '2026-12-02T09:00:00Z' }),
        occurrence({ groupId: anchorOnly.id, venueId: anchor.id, occurredAt: '2026-12-04T09:00:00Z' }),
      ],
    });
  });

  afterEach(() => app.close());

  describe('when the Operator asks about a Venue', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/venues/${crown.id}/errors`, { as: OPERATOR });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('lists only the groups that happened there, counting only that Venue', async () => {
      expect(await response.json()).toMatchObject([
        {
          message: 'Shared error',
          count: 2,
          firstSeenAt: '2026-12-01T09:00:00.000Z',
          lastSeenAt: '2026-12-02T09:00:00.000Z',
        },
      ]);
    });
  });

  describe('when the Operator asks about a Venue that does not exist', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/operator/venues/6b2f1c9e-0d4a-4b7e-9c3a-1e5f8a7d2b40/errors', {
        as: OPERATOR,
      });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when an Owner who is not the Operator asks', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/operator/venues/${crown.id}/errors`, { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'not_found' });
    });
  });
});
