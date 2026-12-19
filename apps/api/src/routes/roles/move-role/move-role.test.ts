import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Runner', email: 'sam@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const THIS_FRIDAY_9_TO_5 = { startsAt: '2026-11-27T09:00:00.000Z', endsAt: '2026-11-27T17:00:00.000Z' };
const THIS_SATURDAY_9_TO_5 = { startsAt: '2026-11-28T09:00:00.000Z', endsAt: '2026-11-28T17:00:00.000Z' };

interface ShiftBody {
  id: string;
  departmentId: string;
}

describe('POST /api/venues/:venueId/roles/:roleId/move', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let bar: { id: string };
  let floor: { id: string };
  let runner: { id: string };
  let sam: { id: string };

  function movePath(ownerVenue: { id: string }, role: { id: string }) {
    return `/api/venues/${ownerVenue.id}/roles/${role.id}/move`;
  }

  function rotaPath(department: { id: string }, weekStart = THIS_WEEK) {
    return `/api/venues/${venue.id}/departments/${department.id}/rotas/${weekStart}`;
  }

  async function shiftIdsOn(department: { id: string }, weekStart = THIS_WEEK) {
    const rota = await app.request('GET', rotaPath(department, weekStart), { as: OWNER });
    return ((await rota.json()) as { shifts: ShiftBody[] }).shifts.map(({ id }) => id);
  }

  async function departmentOfRunner() {
    const roles = await app.request('GET', `/api/venues/${venue.id}/roles`, { as: OWNER });
    return ((await roles.json()) as { id: string; departmentId: string }[]).find(({ id }) => id === runner.id)
      ?.departmentId;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-25T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Bar' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor' });
    bar = await firstDepartmentOf(app.db, venue);
    floor = await createDepartment(app.db, { venue, name: 'Floor' });
    runner = await createRole(app.db, { venue, name: 'Runner', department: bar });
    sam = await createActiveStaffMember(app.db, venue, SAM);
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', movePath(venue, runner), { body: { departmentId: floor.id } });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('POST', movePath(venue, runner), {
        as: OTHER_OWNER,
        body: { departmentId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Role in Bar', async () => {
      expect(await departmentOfRunner()).toBe(bar.id);
    });
  });

  describe("when the Owner moves another venue's Role through their own Venue", () => {
    let otherRole: { id: string };

    beforeEach(async () => {
      otherRole = await createRole(app.db, { venue: otherVenue, name: 'Porter' });
      response = await app.request('POST', movePath(venue, otherRole), {
        as: OWNER,
        body: { departmentId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner moves a Role into another venue's Department", () => {
    beforeEach(async () => {
      const otherDepartment = await firstDepartmentOf(app.db, otherVenue);
      response = await app.request('POST', movePath(venue, runner), {
        as: OWNER,
        body: { departmentId: otherDepartment.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Role in Bar', async () => {
      expect(await departmentOfRunner()).toBe(bar.id);
    });
  });

  describe('when the Owner moves a Role into an archived Department', () => {
    beforeEach(async () => {
      const terrace = await createDepartment(app.db, { venue, name: 'Terrace', archivedAt: new Date('2026-11-01') });
      response = await app.request('POST', movePath(venue, runner), {
        as: OWNER,
        body: { departmentId: terrace.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner moves an archived Role', () => {
    beforeEach(async () => {
      await app.db.role.update({ where: { id: runner.id }, data: { archivedAt: new Date('2026-11-01') } });
      response = await app.request('POST', movePath(venue, runner), {
        as: OWNER,
        body: { departmentId: floor.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when no Department is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', movePath(venue, runner), { as: OWNER, body: {} });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when Runner has a Shift last Week and one still to come, and the Owner moves it to Floor', () => {
    let pastShift: { id: string };
    let comingShift: { id: string };

    beforeEach(async () => {
      pastShift = await createShift(app.db, {
        rota: await createPublishedRotaFor(app.db, { venue, weekStart: LAST_WEEK, department: bar }),
        staffMember: sam,
        ...LAST_MONDAY_9_TO_5,
      });
      comingShift = await createShift(app.db, {
        rota: await createRotaFor(app.db, { venue, weekStart: THIS_WEEK, department: bar }),
        staffMember: sam,
        ...THIS_FRIDAY_9_TO_5,
      });
      response = await app.request('POST', movePath(venue, runner), {
        as: OWNER,
        body: { departmentId: floor.id },
      });
    });

    it('responds with 200 and the Role in Floor', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: runner.id, name: 'Runner', departmentId: floor.id },
      ]);
    });

    it("leaves last Week's Shift on Bar's Rota", async () => {
      expect([await shiftIdsOn(bar, LAST_WEEK), await shiftIdsOn(floor, LAST_WEEK)]).toEqual([[pastShift.id], []]);
    });

    it("leaves the Shift still to come on Bar's Rota", async () => {
      expect([await shiftIdsOn(bar), await shiftIdsOn(floor)]).toEqual([[comingShift.id], []]);
    });

    describe('when the Owner adds a new Runner Shift', () => {
      let added: ShiftBody;

      beforeEach(async () => {
        response = await app.request('POST', `${rotaPath(bar)}/shifts`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...THIS_SATURDAY_9_TO_5, roleId: runner.id },
        });
        added = (await response.json()) as ShiftBody;
      });

      it("puts it on Floor's Rota", async () => {
        expect([response.status, added.departmentId, await shiftIdsOn(floor)]).toEqual([201, floor.id, [added.id]]);
      });
    });
  });

  describe("when Bar's last Week had a Runner Shift and the Owner copies it after moving Runner to Floor", () => {
    let copy: { rota: { shifts: ShiftBody[] }; skippedShifts: number };

    beforeEach(async () => {
      app.setClock('2026-11-20T10:00:00.000Z');
      await createShift(app.db, {
        rota: await createRotaFor(app.db, { venue, weekStart: LAST_WEEK, department: bar }),
        staffMember: sam,
        ...LAST_MONDAY_9_TO_5,
      });
      await app.request('POST', movePath(venue, runner), { as: OWNER, body: { departmentId: floor.id } });
      response = await app.request('POST', `${rotaPath(bar)}/copy-last-week`, { as: OWNER });
      copy = (await response.json()) as typeof copy;
    });

    it("leaves it out of Bar's Rota and counts it as skipped", () => {
      expect([response.status, copy.rota.shifts, copy.skippedShifts]).toEqual([200, [], 1]);
    });
  });
});
