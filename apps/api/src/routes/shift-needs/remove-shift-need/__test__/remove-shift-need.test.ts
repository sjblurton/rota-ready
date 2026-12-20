import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import { createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const FRIDAY = 5;

type Venue = { id: string };
type Department = { id: string };
type ShiftNeed = { id: string };

describe('DELETE /api/venues/:venueId/departments/:departmentId/shift-needs/:shiftNeedId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let main: Department;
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
    const bar = await createRole(app.db, { venueId: ownVenue.id, name: 'Bar', departmentId: main.id });
    const added = await app.request('POST', shiftNeedsPath(main.id), {
      as: OWNER,
      body: { weekday: FRIDAY, roleId: bar.id, startTime: '18:00', endTime: null, headcount: 2 },
    });
    fridayBar = (await added.json()) as ShiftNeed;
  });

  afterEach(() => app.close());

  function shiftNeedsPath(departmentId: string) {
    return `/api/venues/${ownVenue.id}/departments/${departmentId}/shift-needs`;
  }

  function removeShiftNeed(shiftNeedId: string, as = OWNER) {
    return app.request('DELETE', `${shiftNeedsPath(main.id)}/${shiftNeedId}`, { as });
  }

  async function shiftNeedIds() {
    const shiftNeeds = (await (await app.request('GET', shiftNeedsPath(main.id), { as: OWNER })).json()) as ShiftNeed[];
    return shiftNeeds.map(({ id }) => id);
  }

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await removeShiftNeed(fridayBar.id, OTHER_OWNER);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the Shift Need', async () => {
      expect(await shiftNeedIds()).toEqual([fridayBar.id]);
    });
  });

  describe('when the Owner removes it', () => {
    beforeEach(async () => {
      response = await removeShiftNeed(fridayBar.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('no longer lists it', async () => {
      expect(await shiftNeedIds()).toEqual([]);
    });

    describe('when the Owner removes it again', () => {
      beforeEach(async () => {
        response = await removeShiftNeed(fridayBar.id);
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });
});
