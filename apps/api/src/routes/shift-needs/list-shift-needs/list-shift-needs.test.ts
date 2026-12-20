import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const FRIDAY = 5;

type Venue = { id: string };
type Department = { id: string };

describe('GET /api/venues/:venueId/departments/:departmentId/shift-needs', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let bar: Department;
  let kitchen: Department;
  let barStaff: { id: string };
  let chef: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      firstDepartment: 'Bar',
      plan: plan.preview,
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      firstDepartment: 'Main',
      plan: plan.preview,
    });
    bar = await firstDepartmentOf(app.db, ownVenue.id);
    kitchen = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Kitchen' });
    barStaff = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar staff', departmentId: bar.id });
    chef = await createRole(app.db, { venueId: ownVenue.id, name: 'Chef', departmentId: kitchen.id });
  });

  afterEach(() => app.close());

  type ShiftNeedsPathArguments = { venueId: string; departmentId: string };

  function shiftNeedsPath({ venueId, departmentId }: ShiftNeedsPathArguments) {
    return `/api/venues/${venueId}/departments/${departmentId}/shift-needs`;
  }

  function addShiftNeed(departmentId: string, body: object) {
    return app.request('POST', shiftNeedsPath({ venueId: ownVenue.id, departmentId }), { as: OWNER, body });
  }

  async function shiftNeedsOf(departmentId: string) {
    return (await app.request('GET', shiftNeedsPath({ venueId: ownVenue.id, departmentId }), { as: OWNER })).json();
  }

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await addShiftNeed(bar.id, {
        weekday: FRIDAY,
        roleId: barStaff.id,
        startTime: '18:00',
        endTime: null,
        headcount: 2,
      });
      response = await app.request('GET', shiftNeedsPath({ venueId: ownVenue.id, departmentId: bar.id }), {
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner names another venue's Department under their own Venue", () => {
    beforeEach(async () => {
      const otherMain = await firstDepartmentOf(app.db, otherVenue.id);
      response = await app.request('GET', shiftNeedsPath({ venueId: ownVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Bar and the Kitchen each have Shift Needs', () => {
    beforeEach(async () => {
      await addShiftNeed(bar.id, {
        weekday: FRIDAY,
        roleId: barStaff.id,
        startTime: '18:00',
        endTime: null,
        headcount: 2,
      });
      await addShiftNeed(bar.id, {
        weekday: FRIDAY,
        roleId: barStaff.id,
        startTime: '12:00',
        endTime: '18:00',
        headcount: 1,
      });
      await addShiftNeed(bar.id, {
        weekday: FRIDAY,
        roleId: barStaff.id,
        startTime: null,
        endTime: '14:00',
        headcount: 1,
      });
      await addShiftNeed(bar.id, {
        weekday: MONDAY,
        roleId: barStaff.id,
        startTime: '17:00',
        endTime: '23:00',
        headcount: 1,
      });
      await addShiftNeed(kitchen.id, {
        weekday: MONDAY,
        roleId: chef.id,
        startTime: '10:00',
        endTime: '15:00',
        headcount: 1,
      });
      response = await app.request('GET', shiftNeedsPath({ venueId: ownVenue.id, departmentId: bar.id }), {
        as: OWNER,
      });
    });

    it("responds with the Bar's Shift Needs only, by weekday and start, From opening first", async () => {
      const shiftNeeds = (await response.json()) as { weekday: number; startTime: string | null }[];
      expect(shiftNeeds.map(({ weekday, startTime }) => [weekday, startTime])).toEqual([
        [MONDAY, '17:00'],
        [FRIDAY, null],
        [FRIDAY, '12:00'],
        [FRIDAY, '18:00'],
      ]);
    });

    describe('when the Bar staff Role moves to the Kitchen', () => {
      beforeEach(async () => {
        await app.request('POST', `/api/venues/${ownVenue.id}/roles/${barStaff.id}/move`, {
          as: OWNER,
          body: { departmentId: kitchen.id },
        });
      });

      it('takes its Shift Needs off the Bar', async () => {
        expect(await shiftNeedsOf(bar.id)).toEqual([]);
      });

      it('shows its Shift Needs in the Kitchen', async () => {
        const shiftNeeds = (await shiftNeedsOf(kitchen.id)) as { roleId: string }[];
        expect(shiftNeeds.map(({ roleId }) => roleId)).toEqual([
          chef.id,
          barStaff.id,
          barStaff.id,
          barStaff.id,
          barStaff.id,
        ]);
      });
    });

    describe('when the Bar staff Role is archived', () => {
      beforeEach(async () => {
        await app.request('POST', `/api/venues/${ownVenue.id}/roles/${barStaff.id}/archive`, { as: OWNER });
      });

      it('no longer lists its Shift Needs', async () => {
        expect(await shiftNeedsOf(bar.id)).toEqual([]);
      });
    });
  });
});
