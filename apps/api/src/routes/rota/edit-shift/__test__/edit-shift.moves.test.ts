import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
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

type ShiftPathArguments = { venueId: string; weekStart: string; shiftId: string };

async function shiftPath(db: Db, { venueId, weekStart, shiftId }: ShiftPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/shifts/${shiftId}`;
}

function storedShifts(app: TestApp) {
  return app.db.shift.findMany({
    select: { id: true, staffMemberId: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: 'asc' },
  });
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
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Owner moves the Shift to another Staff Member and another day', () => {
    beforeEach(async () => {
      app.setClock('2026-11-16T08:00:00.000Z');
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: jo.id,
            startsAt: '2026-11-18T12:00:00.000Z',
            endsAt: '2026-11-18T20:00:00.000Z',
          },
        },
      );
    });

    it('responds with 200 and the updated Shift', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          id: shift.id,
          version: 2,
          staffMemberId: jo.id,
          startsAt: '2026-11-18T12:00:00.000Z',
          endsAt: '2026-11-18T20:00:00.000Z',
          untilClose: false,
          roleId: expect.any(String),
          role: 'Floor',
          departmentId: expect.any(String),
          notes: null,
          response: 'pending',
          declineReason: null,
          started: false,
          changed: false,
          noCloseTime: false,
        },
      ]);
    });

    it('stores the change on the same Shift', async () => {
      expect(await storedShifts(app)).toEqual([
        {
          id: shift.id,
          staffMemberId: jo.id,
          startsAt: new Date('2026-11-18T12:00:00.000Z'),
          endsAt: new Date('2026-11-18T20:00:00.000Z'),
        },
      ]);
    });
  });

  describe('when the Owner moves the Shift an hour later, over its own old times', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T10:00:00.000Z',
            endsAt: '2026-11-16T18:00:00.000Z',
          },
        },
      );
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('stores the new times', async () => {
      expect(await app.db.shift.findUnique({ where: { id: shift.id } })).toMatchObject({
        startsAt: new Date('2026-11-16T10:00:00.000Z'),
        endsAt: new Date('2026-11-16T18:00:00.000Z'),
      });
    });
  });

  describe('when the Owner moves a Shift in a Draft Rota an hour later', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T10:00:00.000Z',
            endsAt: '2026-11-16T18:00:00.000Z',
          },
        },
      );
    });

    it('does not mark it as changed', async () => {
      expect(await response.json()).toMatchObject({ changed: false });
    });

    it('records nobody as notified', async () => {
      expect(
        await app.db.shift.findUnique({
          where: { id: shift.id },
          select: { notifiedStaffMemberId: true, notifiedStartsAt: true, notifiedEndsAt: true },
        }),
      ).toEqual({ notifiedStaffMemberId: null, notifiedStartsAt: null, notifiedEndsAt: null });
    });
  });

  describe('when the Shift is moved to an archived Staff Member', () => {
    beforeEach(async () => {
      const archived = await createArchivedStaffMember(app.db, ownVenue.id, {
        name: 'Alex Gone',
        role: 'Bar',
        phone: null,
      });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: { staffMemberId: archived.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Shift is moved to another venue's Staff Member", () => {
    let theirs: { id: string };

    beforeEach(async () => {
      theirs = await createActiveStaffMember(app.db, otherVenue.id, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: { staffMemberId: theirs.id, ...MONDAY_9_TO_5 },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Shift with Sam', async () => {
      expect(await app.db.shift.findUnique({ where: { id: shift.id } })).toMatchObject({
        staffMemberId: sam.id,
      });
    });
  });
});
