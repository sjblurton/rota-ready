import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const FRIDAY = 5;
const SATURDAY = 6;

type Venue = { id: string };
type Department = { id: string };
type ShiftNeed = { id: string };

describe('PUT /api/venues/:venueId/departments/:departmentId/shift-needs/:shiftNeedId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let main: Department;
  let bar: { id: string };
  let floor: { id: string };
  let fridayBar: ShiftNeed;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      firstDepartment: 'Main',
      plan: plan.preview,
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      firstDepartment: 'Main',
      plan: plan.preview,
    });
    main = await firstDepartmentOf(app.db, ownVenue.id);
    bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar', departmentId: main.id });
    floor = await createRole(app.db, { venueId: ownVenue.id, name: 'Floor', departmentId: main.id });
    const added = await app.request('POST', shiftNeedsPath({ venueId: ownVenue.id, departmentId: main.id }), {
      as: OWNER,
      body: { weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: '23:00', headcount: 2 },
    });
    fridayBar = (await added.json()) as ShiftNeed;
  });

  afterEach(() => app.close());

  type ShiftNeedsPathArguments = { venueId: string; departmentId: string };

  function shiftNeedsPath({ venueId, departmentId }: ShiftNeedsPathArguments) {
    return `/api/venues/${venueId}/departments/${departmentId}/shift-needs`;
  }

  type EditShiftNeedArguments = {
    venueId: string;
    departmentId: string;
    shiftNeedId: string;
    body: object;
    as?: typeof OWNER;
  };

  function editShiftNeed({ venueId, departmentId, shiftNeedId, body, as = OWNER }: EditShiftNeedArguments) {
    return app.request('PUT', `${shiftNeedsPath({ venueId, departmentId })}/${shiftNeedId}`, {
      as,
      body,
    });
  }

  async function shiftNeedsOf(departmentId: string) {
    return (await app.request('GET', shiftNeedsPath({ venueId: ownVenue.id, departmentId }), { as: OWNER })).json();
  }

  const saturdayFloorUntilClose = () => ({
    weekday: SATURDAY,
    roleId: floor.id,
    startTime: '17:00',
    endTime: null,
    headcount: 3,
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: main.id,
        shiftNeedId: fridayBar.id,
        body: saturdayFloorUntilClose(),
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Shift Need unchanged', async () => {
      expect(await shiftNeedsOf(main.id)).toEqual([
        { id: fridayBar.id, weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: '23:00', headcount: 2 },
      ]);
    });
  });

  describe("when the Owner edits it through another venue's Department", () => {
    beforeEach(async () => {
      const otherMain = await firstDepartmentOf(app.db, otherVenue.id);
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: otherMain.id,
        shiftNeedId: fridayBar.id,
        body: saturdayFloorUntilClose(),
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner edits it through another of their Departments', () => {
    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Kitchen' });
      const chef = await createRole(app.db, { venueId: ownVenue.id, name: 'Chef', departmentId: kitchen.id });
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: kitchen.id,
        shiftNeedId: fridayBar.id,
        body: { ...saturdayFloorUntilClose(), roleId: chef.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Shift Need id is not a UUID', () => {
    beforeEach(async () => {
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: main.id,
        shiftNeedId: 'friday',
        body: saturdayFloorUntilClose(),
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner moves it to another Department's Role", () => {
    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Kitchen' });
      const chef = await createRole(app.db, { venueId: ownVenue.id, name: 'Chef', departmentId: kitchen.id });
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: main.id,
        shiftNeedId: fridayBar.id,
        body: { ...saturdayFloorUntilClose(), roleId: chef.id },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the Owner makes it a Saturday Until Close Floor Shift Need for 3', () => {
    beforeEach(async () => {
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: main.id,
        shiftNeedId: fridayBar.id,
        body: saturdayFloorUntilClose(),
      });
    });

    it('responds with 200 and the changed Shift Need', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: fridayBar.id, weekday: SATURDAY, roleId: floor.id, startTime: '17:00', endTime: null, headcount: 3 },
      ]);
    });

    it('keeps the change', async () => {
      expect(await shiftNeedsOf(main.id)).toEqual([await response.json()]);
    });
  });

  describe('when the body is invalid', () => {
    beforeEach(async () => {
      response = await editShiftNeed({
        venueId: ownVenue.id,
        departmentId: main.id,
        shiftNeedId: fridayBar.id,
        body: { ...saturdayFloorUntilClose(), headcount: 0 },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });
});
