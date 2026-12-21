import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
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
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when the Owner adds the first Shifts of a new Week from two tabs at once', () => {
    let responses: Response[];

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      const path = await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      responses = await Promise.all(
        [sam, jo].map((staffMember) =>
          app.request('POST', path, {
            as: OWNER,
            body: {
              staffMemberId: staffMember.id,
              startsAt: '2026-11-16T09:00:00.000Z',
              endsAt: '2026-11-16T17:00:00.000Z',
            },
          }),
        ),
      );
    });

    it('responds with 201 to both', () => {
      expect(responses.map((each) => each.status)).toEqual([201, 201]);
    });

    it('stores only one Rota', async () => {
      expect(await app.db.rota.count()).toBe(1);
    });

    it('stores both Shifts in that Rota', async () => {
      const rota = await app.db.rota.findFirstOrThrow();
      expect(await app.db.shift.count({ where: { rotaId: rota.id } })).toBe(2);
    });
  });

  describe('when Sam is one of 20 active Staff Members, more than the Free plan lets the Venue add', () => {
    beforeEach(async () => {
      for (let number = 2; number <= 20; number++) {
        await createActiveStaffMember(app.db, ownVenue.id, {
          name: `Staff Member ${number}`,
          role: 'Bar',
          email: `staff-${number}@example.com`,
          phone: null,
        });
      }
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('adds the Shift for Sam with 201', () => {
      expect(response.status).toBe(201);
    });
  });

  describe('when the Owner adds an Overnight Shift that starts on Sunday', () => {
    beforeEach(async () => {
      app.setClock('2026-11-16T08:00:00.000Z');
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-22T20:00:00.000Z',
          endsAt: '2026-11-23T02:00:00.000Z',
        },
      });
    });

    it('responds with 201', () => {
      expect(response.status).toBe(201);
    });

    it("returns the Shift, Pending, with Sam's usual Role and no notes or Decline Reason", async () => {
      expect(await response.json()).toEqual({
        id: expect.any(String),
        version: 1,
        staffMemberId: sam.id,
        startsAt: '2026-11-22T20:00:00.000Z',
        endsAt: '2026-11-23T02:00:00.000Z',
        untilClose: false,
        roleId: expect.any(String),
        role: 'Kitchen',
        departmentId: expect.any(String),
        notes: null,
        response: 'pending',
        declineReason: null,
        started: false,
        changed: false,
        noCloseTime: false,
      });
    });

    it('creates the Draft Rota for that Week and stores the Shift in it', async () => {
      expect(
        await app.db.shift.findMany({
          select: {
            venueId: true,
            staffMemberId: true,
            startsAt: true,
            endsAt: true,
            rota: { select: { venueId: true, weekStart: true, status: true } },
          },
        }),
      ).toEqual([
        {
          venueId: ownVenue.id,
          staffMemberId: sam.id,
          startsAt: new Date('2026-11-22T20:00:00.000Z'),
          endsAt: new Date('2026-11-23T02:00:00.000Z'),
          rota: {
            venueId: ownVenue.id,
            weekStart: new Date('2026-11-16T00:00:00.000Z'),
            status: 'draft',
          },
        },
      ]);
    });

    describe('when the Owner opens that Week', () => {
      beforeEach(async () => {
        response = await app.request('GET', await rotaPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
          as: OWNER,
        });
      });

      it('shows the Shift in the Rota', async () => {
        expect(await response.json()).toMatchObject({
          shifts: [
            {
              id: expect.any(String),
              staffMemberId: sam.id,
              startsAt: '2026-11-22T20:00:00.000Z',
              endsAt: '2026-11-23T02:00:00.000Z',
            },
          ],
        });
      });

      it('still stores only one Rota', async () => {
        expect(await app.db.rota.count()).toBe(1);
      });
    });
  });

  describe('when the Owner adds a Shift to a Published Rota', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('returns it marked as changed, since nobody has been notified about it', async () => {
      expect(await response.json()).toMatchObject({ changed: true });
    });
  });

  describe("when Sam's published Shift from 09:00 to 17:00 on Monday has been deleted", () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      const notified = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
      await app.request('POST', `${await rotaPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START })}/publish`, {
        as: OWNER,
      });
      await app.request(
        'DELETE',
        `${await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START })}/${notified.id}`,
        {
          as: OWNER,
        },
      );
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('lets the Owner add a Shift for Sam at the same time', () => {
      expect(response.status).toBe(201);
    });
  });

  describe('when the Week already has a Rota', () => {
    let rota: { id: string };

    beforeEach(async () => {
      rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      response = await app.request('POST', await shiftsPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('adds the Shift to the existing Rota', async () => {
      expect(await app.db.shift.findMany({ select: { rotaId: true } })).toEqual([{ rotaId: rota.id }]);
    });
  });
});
