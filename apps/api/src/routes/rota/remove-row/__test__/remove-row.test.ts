import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const NEXT_WEEK = '2026-11-23';
const SATURDAY_BEFORE = '2026-11-14T10:00:00.000Z';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Chef', email: 'jo@example.com', phone: null };
const KIM = { name: 'Kim Lee', role: 'Chef', email: 'kim@example.com', phone: null };
const PAT = { name: 'Pat Other', role: 'Bartender', email: 'pat@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows/:staffMemberId', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let sam: { id: string };
  let jo: { id: string; usualRoleId: string };

  function rotaPath(weekStart = WEEK_START) {
    return `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${weekStart}`;
  }

  function removeRow(staffMemberId: string, { as = OWNER, weekStart = WEEK_START } = {}) {
    return app.request('DELETE', `${rotaPath(weekStart)}/rows/${staffMemberId}`, { as });
  }

  async function rotaOf(weekStart = WEEK_START) {
    const got = await app.request('GET', rotaPath(weekStart), { as: OWNER });
    return (await got.json()) as { rows: { staffMemberId: string }[]; shifts: { id: string }[] };
  }

  function storedShiftsOf(staffMemberId: string) {
    return app.db.shift.findMany({ where: { staffMemberId }, select: { startsAt: true } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(SATURDAY_BEFORE);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
    await createShift(app.db, { rota, staffMemberId: jo.id, ...MONDAY_9_TO_5 });
    await createShift(app.db, { rota, staffMemberId: jo.id, ...WEDNESDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('DELETE', `${rotaPath()}/rows/${sam.id}`);
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when the Owner removes Sam, who has no Shifts on the Rota', () => {
    beforeEach(async () => {
      response = await removeRow(sam.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only Jo on the Rota', async () => {
      expect((await rotaOf()).rows).toEqual([{ staffMemberId: jo.id }]);
    });

    it('starts the next Week without Sam', async () => {
      expect((await rotaOf(NEXT_WEEK)).rows).toEqual([{ staffMemberId: jo.id }]);
    });

    describe('when the Owner removes Sam again from another tab', () => {
      beforeEach(async () => {
        response = await removeRow(sam.id);
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });

  describe('when the Owner removes Jo, who has two Shifts on the Draft Rota', () => {
    beforeEach(async () => {
      response = await removeRow(jo.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only Sam, with no Shifts, on the Rota', async () => {
      expect(await rotaOf()).toMatchObject({ rows: [{ staffMemberId: sam.id }], shifts: [] });
    });

    it("deletes Jo's Shifts, which nobody was notified about", async () => {
      expect(await storedShiftsOf(jo.id)).toEqual([]);
    });
  });

  describe('when the Owner removes Kim, who is at the Venue but not on the Rota', () => {
    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      response = await removeRow(kim.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner removes Sam from a Week that has no Rota yet, which would start with Sam from last Week', () => {
    beforeEach(async () => {
      response = await removeRow(sam.id, { weekStart: NEXT_WEEK });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('saves the Week without Sam, and Sam stays off when the Week is opened again', async () => {
      expect((await rotaOf(NEXT_WEEK)).rows).toEqual([{ staffMemberId: jo.id }]);
    });
  });

  describe('when the Owner removes Kim from a Week that has no Rota yet and would not start with Kim', () => {
    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      response = await removeRow(kim.id, { weekStart: NEXT_WEEK });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores no Rota for that Week', async () => {
      expect(await app.db.rota.count({ where: { weekStart: new Date(`${NEXT_WEEK}T00:00:00Z`) } })).toBe(0);
    });
  });

  describe('when the Owner removes Sam from a Week that has ended and has no Rota yet', () => {
    beforeEach(async () => {
      response = await removeRow(sam.id, { weekStart: '2026-11-02' });
    });

    it('responds with 409 rota_week_ended', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_week_ended' }]);
    });

    it('stores no Rota for that Week', async () => {
      expect(await app.db.rota.count({ where: { weekStart: new Date('2026-11-02T00:00:00Z') } })).toBe(0);
    });
  });

  describe('when the Staff Member id is not a uuid', () => {
    beforeEach(async () => {
      response = await removeRow('sam');
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner removes another Venue's Staff Member", () => {
    beforeEach(async () => {
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const pat = await createActiveStaffMember(app.db, otherVenue.id, PAT);
      response = await removeRow(pat.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      response = await removeRow(jo.id, { as: OTHER_OWNER });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps Sam and Jo on the Rota, with their Shifts', async () => {
      expect(await rotaOf()).toMatchObject({
        rows: [{ staffMemberId: sam.id }, { staffMemberId: jo.id }],
        shifts: [{}, {}],
      });
    });
  });

  describe('when the Week has ended', () => {
    beforeEach(async () => {
      app.setClock('2026-11-23T00:30:00.000Z');
      response = await removeRow(sam.id);
    });

    it('responds with 409 rota_week_ended', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_week_ended' }]);
    });

    it('keeps Sam on the Rota', async () => {
      expect((await rotaOf()).rows).toContainEqual({ staffMemberId: sam.id });
    });
  });

  describe('when it is the Week, and Sunday has not ended in the Venue', () => {
    beforeEach(async () => {
      app.setClock('2026-11-22T23:30:00.000Z');
      response = await removeRow(sam.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });
  });

  describe("when it is Tuesday of the Week, after Jo's Monday Shift", () => {
    beforeEach(async () => {
      app.setClock('2026-11-17T12:00:00.000Z');
      response = await removeRow(jo.id);
    });

    it('responds with 409 rota_row_shift_started', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_row_shift_started' }]);
    });

    it('keeps Jo on the Rota with both Shifts', async () => {
      expect(await rotaOf()).toMatchObject({ rows: [{}, { staffMemberId: jo.id }], shifts: [{}, {}] });
    });
  });

  describe("when it is the Monday of the Week, the moment Jo's first Shift starts", () => {
    beforeEach(async () => {
      app.setClock(MONDAY_9_TO_5.startsAt);
      response = await removeRow(jo.id);
    });

    it('responds with 409 rota_row_shift_started', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_row_shift_started' }]);
    });
  });

  describe("when it is the Monday of the Week, before Jo's first Shift", () => {
    beforeEach(async () => {
      app.setClock('2026-11-16T08:59:00.000Z');
      response = await removeRow(jo.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it("deletes Jo's Shifts", async () => {
      expect(await storedShiftsOf(jo.id)).toEqual([]);
    });
  });

  describe("when Jo is removed while another request holds Jo's row lock", () => {
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdStaffMemberLock(jo.id);
      pending = removeRow(jo.id);
      await lock.waitForBlockedRequest();
    });

    describe('when that request adds a Shift for Jo on Friday and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.shift.create({
            data: {
              venueId: rota.venueId,
              rotaId: rota.id,
              departmentId: rota.departmentId,
              staffMemberId: jo.id,
              roleId: jo.usualRoleId,
              startsAt: new Date('2026-11-20T09:00:00.000Z'),
              endsAt: new Date('2026-11-20T17:00:00.000Z'),
            },
          }),
        );
        response = await pending;
      });

      it('responds with 204', () => {
        expect(response.status).toBe(204);
      });

      it("takes the Friday Shift off the Rota with Jo's others", async () => {
        expect(await rotaOf()).toMatchObject({ rows: [{ staffMemberId: sam.id }], shifts: [] });
      });
    });
  });
});
