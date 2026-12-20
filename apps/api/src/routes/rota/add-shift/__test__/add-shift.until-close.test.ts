import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const WEEK_START = '2026-11-16';
const MONDAY = 1;
const TUESDAY = 2;
const FRIDAY = 5;
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };

function venuePath(venueId: string) {
  return `/api/venues/${venueId}`;
}

async function shiftsPath(db: Db, venueId: string) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}/shifts`;
}

type AddUntilCloseShiftOptions = { as?: typeof OWNER; venue?: { id: string } };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts with Until Close', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let sam: { id: string };

  async function addUntilCloseShift(
    startsAt: string,
    { as = OWNER, venue = ownVenue }: AddUntilCloseShiftOptions = {},
  ) {
    return app.request('POST', await shiftsPath(app.db, venue.id), {
      as,
      body: { staffMemberId: sam.id, startsAt, untilClose: true },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
      as: OWNER,
      body: {
        weekdays: [MONDAY],
        periods: [
          { opensAt: '12:00', closesAt: '15:00' },
          { opensAt: '18:00', closesAt: '23:00' },
        ],
      },
    });
    await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [FRIDAY], periods: [{ opensAt: '18:00', closesAt: '02:00' }] },
    });
    await app.request('PATCH', await firstDepartmentPath(app.db, ownVenue.id), {
      as: OWNER,
      body: { closeDownMinutes: 30 },
    });
  });

  afterEach(() => app.close());

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
      response = await addUntilCloseShift('2026-11-16T17:00:00.000Z', { as: OTHER_OWNER });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Owner adds one starting at 17:00 on Monday, between lunch and dinner', () => {
    beforeEach(async () => {
      response = await addUntilCloseShift('2026-11-16T17:00:00.000Z');
    });

    it('responds with 201, ending 30 minutes after dinner closes and marked Until Close', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({ endsAt: '2026-11-16T23:30:00.000Z', untilClose: true }),
      ]);
    });
  });

  describe('when the Owner adds one starting at 10:00 on Monday, before lunch', () => {
    beforeEach(async () => {
      response = await addUntilCloseShift('2026-11-16T10:00:00.000Z');
    });

    it('ends 30 minutes after lunch closes', async () => {
      expect(await response.json()).toMatchObject({ endsAt: '2026-11-16T15:30:00.000Z' });
    });
  });

  describe('when the Owner adds one on Friday, which closes at 02:00', () => {
    beforeEach(async () => {
      response = await addUntilCloseShift('2026-11-20T19:00:00.000Z');
    });

    it('ends at 02:30 on Saturday', async () => {
      expect(await response.json()).toMatchObject({ endsAt: '2026-11-21T02:30:00.000Z' });
    });
  });

  describe("when the Owner adds one starting at 23:30 on Monday, after the day's last period", () => {
    beforeEach(async () => {
      response = await addUntilCloseShift('2026-11-16T23:30:00.000Z');
    });

    it('responds with 409 and the shift_no_close code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_no_close' }]);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe("when Monday's Special Day closes at 21:00", () => {
    beforeEach(async () => {
      await app.request('POST', `${venuePath(ownVenue.id)}/special-days`, {
        as: OWNER,
        body: { date: WEEK_START, note: null, periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
      });
      response = await addUntilCloseShift('2026-11-16T17:00:00.000Z');
    });

    it("ends 30 minutes after the Special Day's close, not Monday's Opening Hours", async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({ endsAt: '2026-11-16T21:30:00.000Z', untilClose: true }),
      ]);
    });
  });

  describe("when Monday's Special Day closes the Venue", () => {
    beforeEach(async () => {
      await app.request('POST', `${venuePath(ownVenue.id)}/special-days`, {
        as: OWNER,
        body: { date: WEEK_START, note: 'Deep clean', periods: [] },
      });
    });

    describe('when the Owner adds an Until Close Shift that day', () => {
      beforeEach(async () => {
        response = await addUntilCloseShift('2026-11-16T17:00:00.000Z');
      });

      it('responds with 409 and the shift_no_close code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_no_close' }]);
      });
    });

    describe('when the Owner adds a Shift with set times that day', () => {
      beforeEach(async () => {
        response = await app.request('POST', await shiftsPath(app.db, ownVenue.id), {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T09:00:00.000Z',
            endsAt: '2026-11-16T13:00:00.000Z',
          },
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });
  });

  describe('when Sam already has a Shift from 23:00 on Monday', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T23:00:00.000Z',
        endsAt: '2026-11-17T01:00:00.000Z',
      });
      response = await addUntilCloseShift('2026-11-16T17:00:00.000Z');
    });

    it('responds with 409 and the shift_overlaps code, using the 23:30 close', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
    });
  });

  describe('when the Until Close Shift would be longer than 16 hours', () => {
    beforeEach(async () => {
      await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [TUESDAY], periods: [{ opensAt: '08:00', closesAt: '23:00' }] },
      });
      response = await addUntilCloseShift('2026-11-17T07:00:00.000Z');
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });
  });

  describe('when the request is not Until Close and has no end', () => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, ownVenue.id), {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-16T17:00:00.000Z', untilClose: false },
      });
    });

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });
  });
});
