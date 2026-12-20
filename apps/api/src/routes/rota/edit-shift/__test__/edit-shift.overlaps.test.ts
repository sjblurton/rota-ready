import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';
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

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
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
    await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when Jo already has a Shift from 16:00 to 20:00 on Monday', () => {
    beforeEach(async () => {
      await createShift(app.db, {
        rota,
        staffMemberId: jo.id,
        startsAt: '2026-11-16T16:00:00.000Z',
        endsAt: '2026-11-16T20:00:00.000Z',
      });
    });

    describe("when Sam's Shift is moved to Jo", () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
          {
            as: OWNER,
            body: { staffMemberId: jo.id, ...MONDAY_9_TO_5 },
          },
        );
      });

      it('responds with 409 and the shift_overlaps code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
      });

      it("leaves Sam's Shift with Sam", async () => {
        expect(await app.db.shift.findUnique({ where: { id: shift.id } })).toMatchObject({
          staffMemberId: sam.id,
        });
      });
    });

    describe("when Sam's Shift is moved to Jo, ending as Jo's starts", () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: jo.id,
              startsAt: '2026-11-16T08:00:00.000Z',
              endsAt: '2026-11-16T16:00:00.000Z',
            },
          },
        );
      });

      it('responds with 200', () => {
        expect(response.status).toBe(200);
      });

      it('moves the Shift to Jo', async () => {
        expect(await app.db.shift.findUnique({ where: { id: shift.id } })).toMatchObject({
          staffMemberId: jo.id,
          startsAt: new Date('2026-11-16T08:00:00.000Z'),
        });
      });
    });
  });

  describe("when Sam's Shift is moved to Tuesday while another request holds Sam's row lock", () => {
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdStaffMemberLock(sam.id);
      pending = app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-17T09:00:00.000Z',
            endsAt: '2026-11-17T17:00:00.000Z',
          },
        },
      );
      await lock.waitForBlockedRequest();
    });

    describe('when that request adds a Shift for Sam on Tuesday and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.shift.create({
            data: {
              venueId: rota.venueId,
              rotaId: rota.id,
              departmentId: rota.departmentId,
              staffMemberId: sam.id,
              roleId: sam.usualRoleId,
              startsAt: new Date('2026-11-17T12:00:00.000Z'),
              endsAt: new Date('2026-11-17T20:00:00.000Z'),
            },
          }),
        );
        response = await pending;
      });

      it('responds with 409 and the shift_overlaps code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
      });

      it("leaves Sam's Shift on Monday", async () => {
        expect(await app.db.shift.findUnique({ where: { id: shift.id } })).toMatchObject({
          startsAt: new Date(MONDAY_9_TO_5.startsAt),
        });
      });
    });
  });
});
