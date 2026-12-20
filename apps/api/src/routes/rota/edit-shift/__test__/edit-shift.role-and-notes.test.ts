import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  createRole,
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
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

type ShiftPathArguments = { venueId: string; weekStart: string; shiftId: string };

async function shiftPath(db: Db, { venueId, weekStart, shiftId }: ShiftPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/shifts/${shiftId}`;
}

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let shift: { id: string };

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
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Owner gives the Shift a Role and notes', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            ...MONDAY_9_TO_5,
            roleId: (await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' })).id,
            notes: 'Prep the specials',
          },
        },
      );
    });

    it('responds with 200 and the Shift with its Role and notes', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ role: 'Bar', notes: 'Prep the specials' }),
      ]);
    });

    describe('when the Owner then clears them', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, roleId: '', notes: null },
          },
        );
      });

      it("responds with the Shift back on Sam's usual Role, with no notes", async () => {
        expect(await response.json()).toMatchObject({ role: 'Kitchen', notes: null });
      });
    });
  });

  describe('when the Role belongs to another venue', () => {
    beforeEach(async () => {
      const otherRole = await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, roleId: otherRole.id },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the Shift on Sam's usual Role", async () => {
      expect(
        await app.db.shift.findUnique({
          where: { id: shift.id },
          select: { role: { select: { name: true } } },
        }),
      ).toEqual({ role: { name: 'Kitchen' } });
    });
  });

  describe.each([
    { scenario: 'the Role is not an id', field: 'roleId', value: 'Bar' },
    { scenario: 'the notes are longer than allowed', field: 'notes', value: 'N'.repeat(501) },
  ])('when $scenario', ({ field, value }) => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, [field]: value },
        },
      );
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it("leaves the Shift with Sam's usual Role and no notes", async () => {
      expect(
        await app.db.shift.findUnique({
          where: { id: shift.id },
          select: { role: { select: { name: true } }, notes: true },
        }),
      ).toEqual({ role: { name: 'Kitchen' }, notes: null });
    });
  });
});
