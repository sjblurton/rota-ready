import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };

type VenueWeek = { venueId: string; weekStart: string };

async function rotaPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}`;
}

async function shiftsPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await rotaPath(db, { venueId, weekStart })}/shifts`;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe("when another venue's Staff Member is sent through the Owner's venue", () => {
    beforeEach(async () => {
      const otherStaffMember = await createActiveStaffMember(app.db, otherVenue.id, JO);
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: otherStaffMember.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });

    it('creates no Rota', async () => {
      expect(await app.db.rota.count()).toBe(0);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      const otherStaffMember = await createActiveStaffMember(app.db, otherVenue.id, JO);
      response = await app.request(
        'POST',
        await shiftsPath(app.db, { venueId: otherVenue.id, weekStart: WEEK_START }),
        {
          as: OWNER,
          body: {
            staffMemberId: otherStaffMember.id,
            startsAt: '2026-11-16T09:00:00.000Z',
            endsAt: '2026-11-16T17:00:00.000Z',
          },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });

    it('creates no Rota', async () => {
      expect(await app.db.rota.count()).toBe(0);
    });
  });
});
