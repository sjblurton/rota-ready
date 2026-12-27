import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('GET /api/staff-apps/:staffMemberId/icon', () => {
  let app: TestApp;
  let response: Response;
  let sam: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Red Lion', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe("when a phone asks for the icon of a Staff Member's app", () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/staff-apps/${sam.id}/icon`);
    });

    it("sends an SVG with the Venue's letters", async () => {
      expect([response.headers.get('content-type'), await response.text()]).toEqual([
        expect.stringContaining('image/svg+xml'),
        expect.stringContaining('>RL</text>'),
      ]);
    });
  });

  describe('when there is no such Staff Member', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/staff-apps/0b0f3a0e-7a57-4a4d-8b8e-2f5a1c9d4e11/icon');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
