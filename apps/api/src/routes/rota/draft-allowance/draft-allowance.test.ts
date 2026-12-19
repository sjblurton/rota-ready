import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SETTLE_MS = 300;
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let path: string;
  let otherPath: string;

  function allowance(departmentPath = path) {
    return app.request('GET', `${departmentPath}/rotas/${NEXT_WEEK}/draft`, { as: OWNER });
  }

  async function startApp(options: Parameters<typeof startTestApp>[0] = {}) {
    app = await startTestApp({ draftLimits: { draftsPerMonth: 3, draftsPerTenMinutes: 100 }, ...options });
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue.id);
    await moveVenueToPreview(app.db, otherVenue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    otherPath = await firstDepartmentPath(app.db, otherVenue.id);
    await createActiveStaffMember(app.db, venue.id, SAM);
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
  }

  async function draftToTheEnd() {
    const drafted = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    await drafted.text();
  }

  afterEach(() => app.close());

  describe('when the Department has Shift Needs and the Venue has drafted once this month', () => {
    beforeEach(async () => {
      await startApp();
      await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
      await draftToTheEnd();
      response = await allowance();
    });

    it('answers how many drafts are left', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { draftsLeft: 2, draftsPerMonth: 3, needsCover: false },
      ]);
    });

    describe('and the next month starts', () => {
      beforeEach(async () => {
        app.setClock('2026-02-01T00:00:00.000Z');
        response = await allowance();
      });

      it('gives every draft back', async () => {
        expect(await response.json()).toMatchObject({ draftsLeft: 3 });
      });
    });
  });

  describe('when the Venue has used every draft this month', () => {
    beforeEach(async () => {
      await startApp({ draftLimits: { draftsPerMonth: 1, draftsPerTenMinutes: 100 } });
      await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
      await draftToTheEnd();
      response = await allowance();
    });

    it('answers none left, never below 0', async () => {
      expect(await response.json()).toMatchObject({ draftsLeft: 0, draftsPerMonth: 1 });
    });
  });

  describe('when the Department has no Shift Needs and no Published Week', () => {
    beforeEach(async () => {
      await startApp();
      response = await allowance();
    });

    it('says it needs cover', async () => {
      expect(await response.json()).toMatchObject({ draftsLeft: 3, needsCover: true });
    });
  });

  describe('when DRAFT_ENABLED is off', () => {
    beforeEach(async () => {
      await startApp({ draftEnabled: false });
      response = await allowance();
    });

    it('responds with 503 and the draft_unavailable code', async () => {
      expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
    });

    it('records no API error, because the contract lists the code', async () => {
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      expect(await app.db.errorGroup.count()).toBe(0);
    });
  });

  describe("when the Department is another Venue's", () => {
    beforeEach(async () => {
      await startApp();
      response = await allowance(otherPath);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      await startApp();
      response = await app.request('GET', `${path}/rotas/${NEXT_WEEK}/draft`);
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });
});
