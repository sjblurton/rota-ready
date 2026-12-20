import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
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

  describe('when a Shift starts just after midnight on Monday in British Summer Time', () => {
    const startsAt = '2026-07-12T23:30:00.000Z';
    const endsAt = '2026-07-13T07:30:00.000Z';

    describe('when it is added to the Week that Monday starts', () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: '2026-07-13' }),
          {
            as: OWNER,
            body: { staffMemberId: sam.id, startsAt, endsAt },
          },
        );
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when it is added to the Week before, where it starts in UTC', () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: '2026-07-06' }),
          {
            as: OWNER,
            body: { staffMemberId: sam.id, startsAt, endsAt },
          },
        );
      });

      it('responds with 400', () => {
        expect(response.status).toBe(400);
      });

      it('stores no Shift', async () => {
        expect(await app.db.shift.count()).toBe(0);
      });
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request(
        'POST',
        await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-17' }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-17T09:00:00.000Z',
            endsAt: '2026-11-17T17:00:00.000Z',
          },
        },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe.each([
    {
      scenario: 'the start is in the next Week',
      body: { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' },
    },
    {
      scenario: 'the start is in the previous Week',
      body: { startsAt: '2026-11-15T09:00:00.000Z', endsAt: '2026-11-15T17:00:00.000Z' },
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
});
