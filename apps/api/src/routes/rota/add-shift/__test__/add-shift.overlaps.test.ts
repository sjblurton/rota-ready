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
  });

  afterEach(() => app.close());

  describe('when the Staff Member already has a Shift from 09:00 to 17:00 on Monday', () => {
    let existing: { id: string };
    let rota: { id: string; venueId: string };

    beforeEach(async () => {
      rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      existing = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
    });

    describe('when a Shift from 16:00 to 20:00 is added for them', () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              startsAt: '2026-11-16T16:00:00.000Z',
              endsAt: '2026-11-16T20:00:00.000Z',
            },
          },
        );
      });

      it('responds with 409 and the shift_overlaps code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
      });

      it('keeps only the existing Shift', async () => {
        expect(await app.db.shift.findMany({ select: { id: true } })).toEqual([{ id: existing.id }]);
      });
    });

    describe('when a Shift starting at 17:00 is added for them', () => {
      beforeEach(async () => {
        response = await app.request(
          'POST',
          await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              startsAt: '2026-11-16T17:00:00.000Z',
              endsAt: '2026-11-16T22:00:00.000Z',
            },
          },
        );
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when a Shift at the same time is added for another Staff Member', () => {
      beforeEach(async () => {
        const jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
        response = await app.request(
          'POST',
          await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          {
            as: OWNER,
            body: {
              staffMemberId: jo.id,
              startsAt: '2026-11-16T09:00:00.000Z',
              endsAt: '2026-11-16T17:00:00.000Z',
            },
          },
        );
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when four Shifts overlapping each other are added for them at once', () => {
      let responses: Response[];

      beforeEach(async () => {
        const path = await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        responses = await Promise.all(
          ['09', '10', '11', '12'].map((hour) =>
            app.request('POST', path, {
              as: OWNER,
              body: {
                staffMemberId: sam.id,
                startsAt: `2026-11-17T${hour}:00:00.000Z`,
                endsAt: '2026-11-17T17:00:00.000Z',
              },
            }),
          ),
        );
      });

      it('accepts one and responds to the others with 409', () => {
        expect(responses.map((each) => each.status).toSorted((a, b) => a - b)).toEqual([201, 409, 409, 409]);
      });

      it('stores only one of them beside the existing Shift', async () => {
        expect(await app.db.shift.count({ where: { rotaId: rota.id } })).toBe(2);
      });
    });
  });

  describe("when the Staff Member's Overnight Shift from the previous Week runs into Monday", () => {
    beforeEach(async () => {
      const previousRota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: '2026-11-09' });
      await createShift(app.db, {
        rota: previousRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-15T20:00:00.000Z',
        endsAt: '2026-11-16T02:00:00.000Z',
      });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T01:00:00.000Z',
          endsAt: '2026-11-16T05:00:00.000Z',
        },
      });
    });

    it('responds with 409', () => {
      expect(response.status).toBe(409);
    });
  });

  describe("when a Shift is added for Sam while another request holds Sam's row lock", () => {
    let rota: { id: string; venueId: string; departmentId: string };
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      lock = await app.holdStaffMemberLock(sam.id);
      pending = app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
      await lock.waitForBlockedRequest();
    });

    describe('when that request adds an overlapping Shift for Sam and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.shift.create({
            data: {
              venueId: rota.venueId,
              rotaId: rota.id,
              departmentId: rota.departmentId,
              staffMemberId: sam.id,
              roleId: sam.usualRoleId,
              startsAt: new Date('2026-11-16T12:00:00.000Z'),
              endsAt: new Date('2026-11-16T20:00:00.000Z'),
            },
          }),
        );
        response = await pending;
      });

      it('responds with 409 and the shift_overlaps code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
      });

      it("stores only the other request's Shift", async () => {
        expect(await app.db.shift.findMany({ select: { startsAt: true } })).toEqual([
          { startsAt: new Date('2026-11-16T12:00:00.000Z') },
        ]);
      });
    });

    describe('when that request archives Sam and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.staffMember.update({
            where: { id: sam.id },
            data: { archivedAt: new Date('2026-11-15T09:00:00.000Z'), email: null },
          }),
        );
        response = await pending;
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it('stores no Shift', async () => {
        expect(await app.db.shift.count()).toBe(0);
      });
    });
  });
});
