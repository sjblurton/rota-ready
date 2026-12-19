import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createUser,
  createVenueFor,
  createRole,
  createDepartment,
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

  describe("when the Owner adds a Shift with another of the Venue's Roles and notes", () => {
    let bar: { id: string };

    beforeEach(async () => {
      bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T23:00:00.000Z',
          roleId: bar.id,
          notes: ' Cash up at close ',
        },
      });
    });

    it('responds with 201 and the Shift with that Role and its notes trimmed', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        expect.objectContaining({ roleId: bar.id, role: 'Bar', notes: 'Cash up at close' }),
      ]);
    });

    it('stores the Role and notes', async () => {
      expect(await app.db.shift.findFirst({ select: { roleId: true, notes: true } })).toEqual({
        roleId: bar.id,
        notes: 'Cash up at close',
      });
    });

    it('leaves the Roles Sam can work unchanged', async () => {
      expect(
        await app.db.staffMemberRole.findMany({
          where: { staffMemberId: sam.id },
          select: { role: { select: { name: true } } },
        }),
      ).toEqual([{ role: { name: 'Kitchen' } }]);
    });
  });

  describe('when the Owner adds a Shift with a Role in another Department', () => {
    let drinks: { id: string };

    beforeEach(async () => {
      drinks = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Drinks' });
      const bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar', departmentId: drinks.id });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T23:00:00.000Z',
          roleId: bar.id,
        },
      });
    });

    it("stores the Shift in its Role's Department", async () => {
      expect(await app.db.shift.findFirst({ select: { departmentId: true } })).toEqual({ departmentId: drinks.id });
    });
  });

  describe('when the Owner adds a Shift with no Role and blank notes', () => {
    beforeEach(async () => {
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T23:00:00.000Z',
          roleId: '',
          notes: '',
        },
      });
    });

    it("responds with the Shift with Sam's usual Role and no notes", async () => {
      expect(await response.json()).toMatchObject({ role: 'Kitchen', notes: null });
    });
  });

  describe('when the Role belongs to another venue', () => {
    beforeEach(async () => {
      const otherRole = await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T17:00:00.000Z',
          endsAt: '2026-11-17T23:00:00.000Z',
          roleId: otherRole.id,
        },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('creates no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });
});
