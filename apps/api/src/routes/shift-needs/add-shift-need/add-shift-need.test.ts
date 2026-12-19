import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const FRIDAY = 5;
const HEADCOUNT_LIMIT = 20;

type Venue = { id: string };
type Department = { id: string };

describe('POST /api/venues/:venueId/departments/:departmentId/shift-needs', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let main: Department;
  let otherMain: Department;
  let bar: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Main', plan: plan.preview });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, {
      name: 'The Anchor',
      firstDepartment: 'Main',
      plan: plan.preview,
    });
    main = await firstDepartmentOf(app.db, ownVenue);
    otherMain = await firstDepartmentOf(app.db, otherVenue);
    bar = await createRole(app.db, { venue: ownVenue, name: 'Bar', department: main });
  });

  afterEach(() => app.close());

  function shiftNeedsPath(venue: Venue, department: Department) {
    return `/api/venues/${venue.id}/departments/${department.id}/shift-needs`;
  }

  function addShiftNeed({
    venue,
    department,
    body,
    as = OWNER,
  }: {
    venue: Venue;
    department: Department;
    body: object;
    as?: typeof OWNER;
  }) {
    return app.request('POST', shiftNeedsPath(venue, department), { as, body });
  }

  async function shiftNeedsOf(venue: Venue, department: Department, as = OWNER) {
    return (await app.request('GET', shiftNeedsPath(venue, department), { as })).json();
  }

  function fridayEvening(role: { id: string }) {
    return { weekday: FRIDAY, roleId: role.id, startTime: '18:00', endTime: '23:00', headcount: 2 };
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', shiftNeedsPath(ownVenue, main), { body: fridayEvening(bar) });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(bar), as: OTHER_OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await shiftNeedsOf(ownVenue, main)).toEqual([]);
    });
  });

  describe("when the Owner names another venue's Department under their own Venue", () => {
    beforeEach(async () => {
      response = await addShiftNeed({ venue: ownVenue, department: otherMain, body: fridayEvening(bar) });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner picks another venue's Role", () => {
    beforeEach(async () => {
      const anchorBar = await createRole(app.db, { venue: otherVenue, name: 'Bar', department: otherMain });
      response = await addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(anchorBar) });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await app.db.shiftNeed.count()).toBe(0);
    });
  });

  describe("when the Owner picks another Department's Role", () => {
    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venue: ownVenue, name: 'Kitchen' });
      const chef = await createRole(app.db, { venue: ownVenue, name: 'Chef', department: kitchen });
      response = await addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(chef) });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('stores nothing', async () => {
      expect(await app.db.shiftNeed.count()).toBe(0);
    });
  });

  describe('when the Role is archived', () => {
    beforeEach(async () => {
      const cellar = await createRole(app.db, { venue: ownVenue, name: 'Cellar', department: main });
      await app.db.role.update({ where: { id: cellar.id }, data: { archivedAt: new Date('2026-01-01') } });
      response = await addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(cellar) });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner adds a Shift Need with set times', () => {
    beforeEach(async () => {
      response = await addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(bar) });
    });

    it('responds with 201 and the Shift Need', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: '23:00', headcount: 2 },
      ]);
    });

    it("lists it in the Department's Shift Needs", async () => {
      expect(await shiftNeedsOf(ownVenue, main)).toEqual([await response.json()]);
    });
  });

  describe('when the Owner adds an Until Close Shift Need', () => {
    beforeEach(async () => {
      response = await addShiftNeed({
        venue: ownVenue,
        department: main,
        body: { ...fridayEvening(bar), endTime: null },
      });
    });

    it('responds with 201 and no end time', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: null, headcount: 2 },
      ]);
    });
  });

  describe('when the Owner adds a From opening Shift Need', () => {
    beforeEach(async () => {
      response = await addShiftNeed({
        venue: ownVenue,
        department: main,
        body: { ...fridayEvening(bar), startTime: null },
      });
    });

    it('responds with 201 and no start time', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), weekday: FRIDAY, roleId: bar.id, startTime: null, endTime: '23:00', headcount: 2 },
      ]);
    });
  });

  describe('when the Owner adds a Shift Need from opening until close', () => {
    beforeEach(async () => {
      response = await addShiftNeed({
        venue: ownVenue,
        department: main,
        body: { ...fridayEvening(bar), startTime: null, endTime: null },
      });
    });

    it('responds with 201 and neither time', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), weekday: FRIDAY, roleId: bar.id, startTime: null, endTime: null, headcount: 2 },
      ]);
    });

    it("lists it in the Department's Shift Needs", async () => {
      expect(await shiftNeedsOf(ownVenue, main)).toEqual([await response.json()]);
    });
  });

  describe('when the Shift Need runs past midnight', () => {
    beforeEach(async () => {
      response = await addShiftNeed({
        venue: ownVenue,
        department: main,
        body: { ...fridayEvening(bar), endTime: '02:00' },
      });
    });

    it('responds with 201 and the early end time', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: '02:00', headcount: 2 },
      ]);
    });
  });

  describe.each([
    { case: 'the Role is missing', change: { roleId: '' } },
    { case: 'the weekday is not one', change: { weekday: 8 } },
    { case: 'it ends when it starts', change: { endTime: '18:00' } },
    { case: 'the start is off the quarter hour', change: { startTime: '18:10' } },
    { case: 'nobody is needed', change: { headcount: 0 } },
    { case: 'too many people are needed', change: { headcount: HEADCOUNT_LIMIT + 1 } },
    { case: 'the headcount is not whole', change: { headcount: 1.5 } },
  ])('when $case', ({ change }) => {
    beforeEach(async () => {
      response = await addShiftNeed({ venue: ownVenue, department: main, body: { ...fridayEvening(bar), ...change } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the Role moves to another Department while the request waits on the Venue lock', () => {
    let lock: VenueLock;

    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venue: ownVenue, name: 'Kitchen' });
      lock = await app.holdVenueLock(ownVenue.id);
      const pending = addShiftNeed({ venue: ownVenue, department: main, body: fridayEvening(bar) });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) => tx.role.update({ where: { id: bar.id }, data: { departmentId: kitchen.id } }));
      response = await pending;
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('stores nothing', async () => {
      expect(await app.db.shiftNeed.count()).toBe(0);
    });
  });
});
