import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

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
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe.each([
    { scenario: 'the Role is not an id', field: 'roleId', value: 'Bar' },
    { scenario: 'the notes are longer than allowed', field: 'notes', value: 'N'.repeat(501) },
  ])('when $scenario', ({ field, value }) => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T23:00:00.000Z',
          [field]: value,
        },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('creates no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe.each([
    {
      scenario: 'the end is before the start',
      body: { startsAt: '2026-11-16T17:00:00.000Z', endsAt: '2026-11-16T09:00:00.000Z' },
    },
    {
      scenario: 'the end is the same as the start',
      body: { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T09:00:00.000Z' },
    },
    {
      scenario: 'the Shift is longer than 16 hours',
      body: { startsAt: '2026-11-16T06:00:00.000Z', endsAt: '2026-11-16T23:00:00.000Z' },
    },
    {
      scenario: 'the start is not on a 15-minute step',
      body: { startsAt: '2026-11-16T09:10:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' },
    },
    {
      scenario: 'the start is not a date and time',
      body: { startsAt: 'Monday 9am', endsAt: '2026-11-16T17:00:00.000Z' },
    },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: { staffMemberId: sam.id, ...body },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe('when the Staff Member is missing from the request', () => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' },
      });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the Staff Member is archived', () => {
    beforeEach(async () => {
      const archived = await createArchivedStaffMember(app.db, ownVenue.id, {
        name: 'Jo Bloggs',
        role: 'Floor',
        phone: null,
      });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: archived.id,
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
  });
});
