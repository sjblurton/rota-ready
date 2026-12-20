import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createPublishedRotaFor,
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
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

type DraftArguments = { weekStart?: string; body?: object };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft, when it is refused', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let department: { id: string };
  let otherDepartment: { id: string };

  function draft({ weekStart = NEXT_WEEK, body = {} }: DraftArguments = {}) {
    return app.request('POST', `/api/venues/${venue.id}/departments/${department.id}/rotas/${weekStart}/draft`, {
      as: OWNER,
      body,
    });
  }

  async function startApp(options: Parameters<typeof startTestApp>[0] = {}) {
    app = await startTestApp(options);
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue.id);
    await moveVenueToPreview(app.db, otherVenue.id);
    department = await firstDepartmentOf(app.db, venue.id);
    otherDepartment = await firstDepartmentOf(app.db, otherVenue.id);
    await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
  }

  afterEach(() => app.close());

  describe('when DRAFT_ENABLED is off', () => {
    beforeEach(async () => {
      await startApp({ draftEnabled: false });
      response = await draft();
    });

    it('responds with 503 and the draft_unavailable code', async () => {
      expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
    });

    it('asks the model nothing', () => {
      expect(app.answerModel.toolCallRequests).toEqual([]);
    });

    it('tells the Venue it cannot draft with AI', async () => {
      const venueResponse = await app.request('GET', `/api/venues/${venue.id}`, { as: OWNER });
      expect(await venueResponse.json()).toMatchObject({ plan: 'preview', canDraftRota: false });
    });
  });

  describe('when there is no Anthropic key', () => {
    beforeEach(async () => {
      await startApp({ withAnswerModel: false });
      response = await draft();
    });

    it('responds with 503 and the draft_unavailable code', async () => {
      expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
    });
  });

  describe.each([
    ['Free', moveVenueToFree],
    ['Pro', moveVenueToPro],
  ])('when the Venue is on the %s plan', (_plan, moveVenue) => {
    beforeEach(async () => {
      await startApp();
      await moveVenue(app.db, venue.id);
      response = await draft();
    });

    it('responds with 503 and the draft_unavailable code', async () => {
      expect([response.status, await response.json()]).toEqual([503, { code: 'draft_unavailable' }]);
    });

    it('tells the Venue it cannot draft with AI', async () => {
      const venueResponse = await app.request('GET', `/api/venues/${venue.id}`, { as: OWNER });
      expect(await venueResponse.json()).toMatchObject({ canDraftRota: false });
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      await startApp();
      response = await app.request(
        'POST',
        `/api/venues/${venue.id}/departments/${department.id}/rotas/${NEXT_WEEK}/draft`,
        {
          body: {},
        },
      );
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await startApp();
      response = await app.request(
        'POST',
        `/api/venues/${otherVenue.id}/departments/${otherDepartment.id}/rotas/${NEXT_WEEK}/draft`,
        { as: OWNER, body: {} },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('asks the model nothing', () => {
      expect(app.answerModel.toolCallRequests).toEqual([]);
    });
  });

  describe("when the Department is another Venue's", () => {
    beforeEach(async () => {
      await startApp();
      response = await app.request(
        'POST',
        `/api/venues/${venue.id}/departments/${otherDepartment.id}/rotas/${NEXT_WEEK}/draft`,
        { as: OWNER, body: {} },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      await startApp();
      response = await draft({ weekStart: '2026-01-13' });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the instructions are over 1,000 characters', () => {
    beforeEach(async () => {
      await startApp({ draftEnabled: false });
      response = await draft({ body: { instructions: 'x'.repeat(1001) } });
    });

    it('responds with 400 before the feature check', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the Week is Published', () => {
    beforeEach(async () => {
      await startApp();
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: department.id });
      response = await draft();
    });

    it('responds with 409 and the rota_already_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
    });

    it('asks the model nothing', () => {
      expect(app.answerModel.toolCallRequests).toEqual([]);
    });
  });

  describe('when the Week has started', () => {
    beforeEach(async () => {
      await startApp();
      response = await draft({ weekStart: '2026-01-05' });
    });

    it('responds with 409 and the shift_started code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_started' }]);
    });

    it('records no draft run', async () => {
      expect(await app.db.draftRun.count()).toBe(0);
    });
  });

  describe('when the Week is Published and the Venue is on Free', () => {
    beforeEach(async () => {
      await startApp();
      await moveVenueToFree(app.db, venue.id);
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: department.id });
      response = await draft();
    });

    it('answers draft_unavailable first', async () => {
      expect(await response.json()).toEqual({ code: 'draft_unavailable' });
    });
  });
});
