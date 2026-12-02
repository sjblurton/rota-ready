import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  createRole,
  createDepartment,
} from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };

function rotaPath(venue: { id: string }, weekStart: string) {
  return `/api/venues/${venue.id}/rotas/${weekStart}`;
}

function shiftsPath(venue: { id: string }, weekStart: string) {
  return `${rotaPath(venue, weekStart)}/shifts`;
}

describe('POST /api/venues/:venueId/rotas/:weekStart/shifts', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };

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
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when the Owner adds the first Shifts of a new Week from two tabs at once', () => {
    let responses: Response[];

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, ownVenue, JO);
      responses = await Promise.all(
        [sam, jo].map((staffMember) =>
          app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
        await createActiveStaffMember(app.db, ownVenue, {
          name: `Staff Member ${number}`,
          role: 'Bar',
          email: `staff-${number}@example.com`,
          phone: null,
        });
      }
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
        staffMemberId: sam.id,
        startsAt: '2026-11-22T20:00:00.000Z',
        endsAt: '2026-11-23T02:00:00.000Z',
        untilClose: false,
        roleId: expect.any(String),
        role: 'Kitchen',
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
        response = await app.request('GET', rotaPath(ownVenue, WEEK_START), { as: OWNER });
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

  describe('when the Owner adds a Shift with another of the Venue\'s Roles and notes', () => {
    let bar: { id: string };

    beforeEach(async () => {
      bar = await createRole(app.db, ownVenue, 'Bar');
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      expect(
        await app.db.shift.findFirst({ select: { roleId: true, notes: true } }),
      ).toEqual({ roleId: bar.id, notes: 'Cash up at close' });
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
      drinks = await createDepartment(app.db, ownVenue, 'Drinks');
      const bar = await createRole(app.db, ownVenue, 'Bar', { department: drinks });
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      const otherRole = await createRole(app.db, otherVenue, 'Bar');
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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

  describe.each([
    { scenario: 'the Role is not an id', field: 'roleId', value: 'Bar' },
    { scenario: 'the notes are longer than allowed', field: 'notes', value: 'N'.repeat(501) },
  ])('when $scenario', ({ field, value }) => {
    beforeEach(async () => {
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      expect([response.status, await response.json()]).toEqual([
        400,
        { code: 'invalid_request' },
      ]);
    });

    it('creates no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe('when the Owner adds a Shift to a Published Rota', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, ownVenue, WEEK_START);
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      const rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      const notified = await createShift(app.db, rota, sam, {
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
      await app.request('POST', `${rotaPath(ownVenue, WEEK_START)}/publish`, { as: OWNER });
      await app.request('DELETE', `${shiftsPath(ownVenue, WEEK_START)}/${notified.id}`, {
        as: OWNER,
      });
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T09:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
    });

    it('adds the Shift to the existing Rota', async () => {
      expect(await app.db.shift.findMany({ select: { rotaId: true } })).toEqual([
        { rotaId: rota.id },
      ]);
    });
  });

  describe('when a Shift starts just after midnight on Monday in British Summer Time', () => {
    const startsAt = '2026-07-12T23:30:00.000Z';
    const endsAt = '2026-07-13T07:30:00.000Z';

    describe('when it is added to the Week that Monday starts', () => {
      beforeEach(async () => {
        response = await app.request('POST', shiftsPath(ownVenue, '2026-07-13'), {
          as: OWNER,
          body: { staffMemberId: sam.id, startsAt, endsAt },
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when it is added to the Week before, where it starts in UTC', () => {
      beforeEach(async () => {
        response = await app.request('POST', shiftsPath(ownVenue, '2026-07-06'), {
          as: OWNER,
          body: { staffMemberId: sam.id, startsAt, endsAt },
        });
      });

      it('responds with 400', () => {
        expect(response.status).toBe(400);
      });

      it('stores no Shift', async () => {
        expect(await app.db.shift.count()).toBe(0);
      });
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
      scenario: 'the start is in the next Week',
      body: { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' },
    },
    {
      scenario: 'the start is in the previous Week',
      body: { startsAt: '2026-11-15T09:00:00.000Z', endsAt: '2026-11-15T17:00:00.000Z' },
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
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
        as: OWNER,
        body: { staffMemberId: sam.id, ...body },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([
        400,
        { code: 'invalid_request' },
      ]);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });

  describe('when the Staff Member already has a Shift from 09:00 to 17:00 on Monday', () => {
    let existing: { id: string };
    let rota: { id: string; venueId: string };

    beforeEach(async () => {
      rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      existing = await createShift(app.db, rota, sam, {
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
    });

    describe('when a Shift from 16:00 to 20:00 is added for them', () => {
      beforeEach(async () => {
        response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T16:00:00.000Z',
            endsAt: '2026-11-16T20:00:00.000Z',
          },
        });
      });

      it('responds with 409 and the shift_overlaps code', async () => {
        expect([response.status, await response.json()]).toEqual([
          409,
          { code: 'shift_overlaps' },
        ]);
      });

      it('keeps only the existing Shift', async () => {
        expect(await app.db.shift.findMany({ select: { id: true } })).toEqual([
          { id: existing.id },
        ]);
      });
    });

    describe('when a Shift starting at 17:00 is added for them', () => {
      beforeEach(async () => {
        response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T17:00:00.000Z',
            endsAt: '2026-11-16T22:00:00.000Z',
          },
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when a Shift at the same time is added for another Staff Member', () => {
      beforeEach(async () => {
        const jo = await createActiveStaffMember(app.db, ownVenue, JO);
        response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
          as: OWNER,
          body: {
            staffMemberId: jo.id,
            startsAt: '2026-11-16T09:00:00.000Z',
            endsAt: '2026-11-16T17:00:00.000Z',
          },
        });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe('when four Shifts overlapping each other are added for them at once', () => {
      let responses: Response[];

      beforeEach(async () => {
        responses = await Promise.all(
          ['09', '10', '11', '12'].map((hour) =>
            app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
        expect(responses.map((each) => each.status).sort()).toEqual([201, 409, 409, 409]);
      });

      it('stores only one of them beside the existing Shift', async () => {
        expect(await app.db.shift.count({ where: { rotaId: rota.id } })).toBe(2);
      });
    });
  });

  describe("when the Staff Member's Overnight Shift from the previous Week runs into Monday", () => {
    beforeEach(async () => {
      const previousRota = await createRotaFor(app.db, ownVenue, '2026-11-09');
      await createShift(app.db, previousRota, sam, {
        startsAt: '2026-11-15T20:00:00.000Z',
        endsAt: '2026-11-16T02:00:00.000Z',
      });
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      lock = await app.holdStaffMemberLock(sam.id);
      pending = app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
        expect([response.status, await response.json()]).toEqual([
          409,
          { code: 'shift_overlaps' },
        ]);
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

  describe('when the Staff Member is missing from the request', () => {
    beforeEach(async () => {
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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
      const archived = await createArchivedStaffMember(app.db, ownVenue, {
        name: 'Jo Bloggs',
        role: 'Floor',
        phone: null,
      });
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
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

  describe("when another venue's Staff Member is sent through the Owner's venue", () => {
    beforeEach(async () => {
      const otherStaffMember = await createActiveStaffMember(app.db, otherVenue, JO);
      response = await app.request('POST', shiftsPath(ownVenue, WEEK_START), {
        as: OWNER,
        body: {
          staffMemberId: otherStaffMember.id,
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

    it('creates no Rota', async () => {
      expect(await app.db.rota.count()).toBe(0);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      const otherStaffMember = await createActiveStaffMember(app.db, otherVenue, JO);
      response = await app.request('POST', shiftsPath(otherVenue, WEEK_START), {
        as: OWNER,
        body: {
          staffMemberId: otherStaffMember.id,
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

    it('creates no Rota', async () => {
      expect(await app.db.rota.count()).toBe(0);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request('POST', shiftsPath(ownVenue, '2026-11-17'), {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-17T09:00:00.000Z',
          endsAt: '2026-11-17T17:00:00.000Z',
        },
      });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('stores no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });
  });
});
