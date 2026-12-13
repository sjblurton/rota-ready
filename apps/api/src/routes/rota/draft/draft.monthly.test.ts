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
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NEXT_WEEK = '2026-01-12';
const FEBRUARY_WEEK = '2026-02-09';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-14' };

describe('Draft with AI limits, monthly', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let path: string;

  async function startApp(draftLimits: Partial<DraftSettings> = {}, { withCover = true } = {}) {
    app = await startTestApp({ draftLimits: { draftsPerTenMinutes: 100, ...draftLimits } });
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue);
    path = await firstDepartmentPath(app.db, venue);
    await createActiveStaffMember(app.db, venue, SAM);
    if (withCover) await createShiftNeed(app.db, venue, SAM.role);
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
  }

  function draft(weekStart = NEXT_WEEK, body: object = {}) {
    return app.request('POST', `${path}/rotas/${weekStart}/draft`, { as: OWNER, body });
  }

  async function draftToTheEnd(weekStart = NEXT_WEEK, body: object = {}) {
    const drafted = await draft(weekStart, body);
    await drafted.text();
    return drafted;
  }

  async function startDraftThatWaitsForStop(body: object = {}) {
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]], 'wait-for-abort');
    const disconnect = new AbortController();
    const running = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, {
      as: OWNER,
      body,
      signal: disconnect.signal,
    });
    await expect.poll(() => app.db.draftRun.count({ where: { outcome: null } })).toBe(1);
    return {
      async stop() {
        disconnect.abort();
        await running.body?.cancel().catch(() => undefined);
        await expect.poll(() => app.db.draftRun.count({ where: { outcome: null } })).toBe(0);
        app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      },
    };
  }

  afterEach(() => app.close());

  describe('when the Venue has used its drafts this calendar month', () => {
    beforeEach(async () => {
      await startApp({ draftsPerMonth: 2 });
      await draftToTheEnd();
      await draftToTheEnd();
      response = await draft();
    });

    it('responds with 429 and the draft_rate_limited code', async () => {
      expect([response.status, await response.json()]).toEqual([429, { code: 'draft_rate_limited' }]);
    });

    it('asks the model for the two drafts only', () => {
      expect(app.answerModel.toolCallRequests).toHaveLength(2);
    });

    it('records no third draft run', async () => {
      expect(await app.db.draftRun.count()).toBe(2);
    });

    describe('and the clock moves to the 1st of the next month', () => {
      beforeEach(async () => {
        app.setClock('2026-02-01T00:00:00.000Z');
        response = await draft(FEBRUARY_WEEK);
      });

      it('allows a draft again', () => {
        expect(response.status).toBe(200);
      });
    });

    describe('and the clock is still on the last minute of the month', () => {
      beforeEach(async () => {
        app.setClock('2026-01-31T23:59:00.000Z');
        response = await draft(FEBRUARY_WEEK);
      });

      it('still refuses', () => {
        expect(response.status).toBe(429);
      });
    });

    describe('and another Venue drafts', () => {
      let otherPath: string;

      beforeEach(async () => {
        const otherVenue = await createVenueFor(app.db, OTHER_OWNER, {
          name: 'The Anchor',
          firstDepartment: 'Kitchen',
        });
        await moveVenueToPreview(app.db, otherVenue);
        otherPath = await firstDepartmentPath(app.db, otherVenue);
        await createActiveStaffMember(app.db, otherVenue, SAM);
        await createShiftNeed(app.db, otherVenue, SAM.role);
        response = await app.request('POST', `${otherPath}/rotas/${NEXT_WEEK}/draft`, {
          as: OTHER_OWNER,
          body: {},
        });
      });

      it('has its own count', () => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('when the Venue has used its drafts and the Owner retries a stopped draft', () => {
    beforeEach(async () => {
      await startApp({ draftsPerMonth: 1 });
      const running = await startDraftThatWaitsForStop();
      await running.stop();
      response = await draft(NEXT_WEEK, { retry: true });
    });

    it('carries on without using up another draft', () => {
      expect(response.status).toBe(200);
    });

    it('links the retry to the stopped run', async () => {
      const [stopped, retry] = await app.db.draftRun.findMany({ orderBy: { startedAt: 'asc' } });
      expect([stopped?.outcome, retry?.retryOfId]).toEqual(['stopped', stopped?.id]);
    });

    describe('and the Owner retries it a second time', () => {
      beforeEach(async () => {
        await response.text();
        response = await draft(NEXT_WEEK, { retry: true });
      });

      it('counts as a new draft, so the Venue has none left', () => {
        expect(response.status).toBe(429);
      });
    });
  });

  describe('when the Owner retries a draft that finished', () => {
    beforeEach(async () => {
      await startApp({ draftsPerMonth: 1 });
      await draftToTheEnd();
      response = await draft(NEXT_WEEK, { retry: true });
    });

    it('counts as a new draft, so the Venue has none left', () => {
      expect(response.status).toBe(429);
    });
  });

  describe('when the Owner retries a draft that failed', () => {
    beforeEach(async () => {
      await startApp({ draftsPerMonth: 1 });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]], 'fail');
      await draftToTheEnd();
      app.answerModel.callToolWith([[WEDNESDAY_9_TO_5]]);
      response = await draft(NEXT_WEEK, { retry: true });
    });

    it('carries on without using up another draft', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when a stopped draft has no retry to carry on, because the Owner drafted again since', () => {
    beforeEach(async () => {
      await startApp({ draftsPerMonth: 2 });
      const running = await startDraftThatWaitsForStop();
      await running.stop();
      app.setClock('2026-01-05T12:01:00.000Z');
      await draftToTheEnd();
      response = await draft(NEXT_WEEK, { retry: true });
    });

    it('counts the retry as a new draft', () => {
      expect(response.status).toBe(429);
    });
  });
});
