import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import {
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  moveVenueToFree,
  moveVenueToPreview,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const FRIDAY = 5;

type Venue = { id: string };
type Department = { id: string };
type Role = { id: string };
type ShiftNeed = { id: string; headcount: number };

describe('Shift Needs on each plan', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let main: Department;
  let bar: Role;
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
    await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main', plan: plan.preview });
    main = await firstDepartmentOf(app.db, ownVenue.id);
    bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar', departmentId: main.id });
    const added = await app.request('POST', shiftNeedsPath(), { as: OWNER, body: fridayEvening(2) });
    fridayBar = (await added.json()) as ShiftNeed;
  });

  afterEach(() => app.close());

  function shiftNeedsPath() {
    return `/api/venues/${ownVenue.id}/departments/${main.id}/shift-needs`;
  }

  function shiftNeedPath() {
    return `${shiftNeedsPath()}/${fridayBar.id}`;
  }

  function fridayEvening(headcount: number) {
    return { weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: null, headcount };
  }

  describe('when a member of another venue requests them', () => {
    beforeEach(async () => {
      response = await app.request('GET', shiftNeedsPath(), { as: OTHER_OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Venue is on Preview, the plan with Shift Needs', () => {
    beforeEach(async () => {
      response = await app.request('GET', shiftNeedsPath(), { as: OWNER });
    });

    it('lists its Shift Needs', async () => {
      expect([response.status, await response.json()]).toEqual([200, [expect.objectContaining({ id: fridayBar.id })]]);
    });
  });

  describe.each([
    ['Free', moveVenueToFree],
    ['Pro', moveVenueToPro],
  ])('when the Venue moves to %s', (_plan, moveVenue) => {
    beforeEach(async () => {
      await moveVenue(app.db, ownVenue.id);
    });

    describe.each([
      { action: 'lists', method: 'GET', target: 'all', headcount: null },
      { action: 'adds', method: 'POST', target: 'all', headcount: 1 },
      { action: 'edits', method: 'PUT', target: 'one', headcount: 3 },
      { action: 'removes', method: 'DELETE', target: 'one', headcount: null },
    ] as const)('and the Owner $action Shift Needs', ({ method, target, headcount }) => {
      beforeEach(async () => {
        const path = target === 'all' ? shiftNeedsPath() : shiftNeedPath();
        const body = headcount === null ? undefined : fridayEvening(headcount);
        response = await app.request(method, path, { as: OWNER, body });
      });

      it('responds with 403 and the not_in_plan code', async () => {
        expect([response.status, await response.json()]).toEqual([403, { code: 'not_in_plan' }]);
      });
    });

    describe('and back to Preview', () => {
      beforeEach(async () => {
        await app.request('PUT', shiftNeedPath(), { as: OWNER, body: fridayEvening(3) });
        await app.request('DELETE', shiftNeedPath(), { as: OWNER });
        await moveVenueToPreview(app.db, ownVenue.id);
        response = await app.request('GET', shiftNeedsPath(), { as: OWNER });
      });

      it('keeps the Shift Needs as they were before the move', async () => {
        expect(await response.json()).toEqual([expect.objectContaining({ id: fridayBar.id, headcount: 2 })]);
      });
    });
  });
});
