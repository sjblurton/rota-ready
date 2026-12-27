import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('GET /api/staff-apps/:staffMemberId/manifest', () => {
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

  describe("when a phone asks for a Staff Member's app without logging in", () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/staff-apps/${sam.id}/manifest`);
    });

    it('names the app after the Venue, and opens it on an address that holds no Staff Link', async () => {
      expect(await response.json()).toMatchObject({
        id: `/my-shifts/${sam.id}`,
        start_url: `/my-shifts/${sam.id}`,
        scope: `/my-shifts/${sam.id}`,
        name: 'The Red Lion',
        short_name: 'The Red Lion',
        display: 'standalone',
        icons: [
          { src: `/api/staff-apps/${sam.id}/icon`, purpose: 'any' },
          { src: `/api/staff-apps/${sam.id}/icon`, purpose: 'maskable' },
        ],
      });
    });
  });

  describe('when there is no such Staff Member', () => {
    beforeEach(async () => {
      response = await app.request('GET', '/api/staff-apps/0b0f3a0e-7a57-4a4d-8b8e-2f5a1c9d4e11/manifest');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
