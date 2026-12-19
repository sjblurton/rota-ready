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
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

async function shiftPath(
  db: Db,
  { venue, weekStart, shift }: { venue: { id: string }; weekStart: string; shift: { id: string } },
) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${weekStart}/shifts/${shift.id}`;
}

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let jo: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let shift: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue, SAM);
    jo = await createActiveStaffMember(app.db, ownVenue, JO);
    rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMember: sam, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: ownVenue, weekStart: WEEK_START, shift }),
        {
          body: { staffMemberId: jo.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    let theirShift: { id: string };

    beforeEach(async () => {
      const theirStaffMember = await createActiveStaffMember(app.db, otherVenue, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      const theirRota = await createRotaFor(app.db, { venue: otherVenue, weekStart: WEEK_START });
      theirShift = await createShift(app.db, { rota: theirRota, staffMember: theirStaffMember, ...MONDAY_9_TO_5 });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: otherVenue, weekStart: WEEK_START, shift: theirShift }),
        {
          as: OWNER,
          body: {
            staffMemberId: theirStaffMember.id,
            startsAt: MONDAY_9_TO_5.startsAt,
            endsAt: '2026-11-16T18:00:00.000Z',
          },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Shift as it was", async () => {
      expect(await app.db.shift.findUnique({ where: { id: theirShift.id } })).toMatchObject({
        endsAt: new Date(MONDAY_9_TO_5.endsAt),
      });
    });
  });

  describe("when another venue's Shift is sent through the Owner's venue", () => {
    let theirShift: { id: string };
    let theirStaffMember: { id: string };

    beforeEach(async () => {
      theirStaffMember = await createActiveStaffMember(app.db, otherVenue, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      const theirRota = await createRotaFor(app.db, { venue: otherVenue, weekStart: WEEK_START });
      theirShift = await createShift(app.db, { rota: theirRota, staffMember: theirStaffMember, ...MONDAY_9_TO_5 });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: ownVenue, weekStart: WEEK_START, shift: theirShift }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Shift with its own Staff Member", async () => {
      expect(await app.db.shift.findUnique({ where: { id: theirShift.id } })).toMatchObject({
        staffMemberId: theirStaffMember.id,
      });
    });
  });

  describe("when the Shift is sent through another Week's URL", () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: ownVenue, weekStart: '2026-11-23', shift }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-23T09:00:00.000Z',
            endsAt: '2026-11-23T17:00:00.000Z',
          },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Shift ID is not a UUID', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: ownVenue, weekStart: WEEK_START, shift: { id: 'abc' } }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venue: ownVenue, weekStart: '2026-11-17', shift }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
