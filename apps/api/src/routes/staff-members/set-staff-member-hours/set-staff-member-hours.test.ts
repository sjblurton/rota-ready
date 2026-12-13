import type { StaffMember } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createArchivedStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('PUT /api/venues/:venueId/staff-members/:staffMemberId/hours', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let alexId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    alexId = (await createActiveStaffMember(app.db, ownVenue, ALEX)).id;
  });

  afterEach(() => app.close());

  function hoursPath(venue: { id: string }, staffMemberId: string) {
    return `/api/venues/${venue.id}/staff-members/${staffMemberId}/hours`;
  }

  async function hoursAsListed(venue: { id: string }, as: { id: string; email: string }) {
    const list = await app.request('GET', `/api/venues/${venue.id}/staff-members`, { as });
    return ((await list.json()) as StaffMember[]).map(({ targetHours, maximumHours }) => ({
      targetHours,
      maximumHours,
    }));
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', hoursPath(ownVenue, alexId), {
        body: { targetHours: 30, maximumHours: 40 },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      const samId = (await createActiveStaffMember(app.db, otherVenue, SAM)).id;
      response = await app.request('PUT', hoursPath(otherVenue, samId), {
        as: OWNER,
        body: { targetHours: 30, maximumHours: 40 },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Staff Member without hours", async () => {
      expect(await hoursAsListed(otherVenue, OTHER_OWNER)).toEqual([{ targetHours: null, maximumHours: null }]);
    });
  });

  describe("when the Owner sends another venue's Staff Member ID through their own venue's URL", () => {
    beforeEach(async () => {
      const samId = (await createActiveStaffMember(app.db, otherVenue, SAM)).id;
      response = await app.request('PUT', hoursPath(ownVenue, samId), {
        as: OWNER,
        body: { targetHours: 30, maximumHours: 40 },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    { scenario: 'does not exist', staffMemberId: () => Promise.resolve(randomUUID()) },
    { scenario: 'ID is not a UUID', staffMemberId: () => Promise.resolve('not-a-uuid') },
    {
      scenario: 'is archived',
      staffMemberId: async (venue: { id: string }) =>
        (await createArchivedStaffMember(app.db, venue, { ...SAM, name: 'Jo Archived' })).id,
    },
  ])('when the Staff Member $scenario', ({ staffMemberId }) => {
    beforeEach(async () => {
      response = await app.request('PUT', hoursPath(ownVenue, await staffMemberId(ownVenue)), {
        as: OWNER,
        body: { targetHours: 30, maximumHours: 40 },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner sets a Target of 37.5 hours and a Maximum of 48', () => {
    beforeEach(async () => {
      response = await app.request('PUT', hoursPath(ownVenue, alexId), {
        as: OWNER,
        body: { targetHours: 37.5, maximumHours: 48 },
      });
    });

    it('returns Alex with those hours', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ id: alexId, targetHours: 37.5, maximumHours: 48 }),
      ]);
    });

    it('lists Alex with those hours', async () => {
      expect(await hoursAsListed(ownVenue, OWNER)).toEqual([{ targetHours: 37.5, maximumHours: 48 }]);
    });

    describe('and then clears the Target', () => {
      beforeEach(async () => {
        response = await app.request('PUT', hoursPath(ownVenue, alexId), {
          as: OWNER,
          body: { targetHours: null, maximumHours: 48 },
        });
      });

      it('keeps only the Maximum', async () => {
        expect(await hoursAsListed(ownVenue, OWNER)).toEqual([{ targetHours: null, maximumHours: 48 }]);
      });
    });

    describe('and then sends hours that break a rule', () => {
      beforeEach(async () => {
        response = await app.request('PUT', hoursPath(ownVenue, alexId), {
          as: OWNER,
          body: { targetHours: 50, maximumHours: 40 },
        });
      });

      it('responds with 400 and the invalid_request code', async () => {
        expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
      });

      it("leaves Alex's hours unchanged", async () => {
        expect(await hoursAsListed(ownVenue, OWNER)).toEqual([{ targetHours: 37.5, maximumHours: 48 }]);
      });
    });
  });

  describe.each([
    { scenario: 'a Target above the Maximum', body: { targetHours: 41, maximumHours: 40 } },
    { scenario: 'zero hours', body: { targetHours: 0, maximumHours: null } },
    { scenario: 'more hours than a Week has', body: { targetHours: null, maximumHours: 168.25 } },
    { scenario: 'hours that are not whole quarter hours', body: { targetHours: 30.1, maximumHours: null } },
    { scenario: 'hours as text', body: { targetHours: '30', maximumHours: null } },
    { scenario: 'no Maximum field', body: { targetHours: 30 } },
  ])('when the Owner sends $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('PUT', hoursPath(ownVenue, alexId), { as: OWNER, body });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the Owner sets a Target equal to the Maximum, at the most a Week allows', () => {
    beforeEach(async () => {
      response = await app.request('PUT', hoursPath(ownVenue, alexId), {
        as: OWNER,
        body: { targetHours: 168, maximumHours: 168 },
      });
    });

    it('saves both', async () => {
      expect(await hoursAsListed(ownVenue, OWNER)).toEqual([{ targetHours: 168, maximumHours: 168 }]);
    });
  });
});
