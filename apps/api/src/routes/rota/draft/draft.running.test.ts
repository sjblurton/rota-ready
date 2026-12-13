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
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const ELEVEN_MINUTES_MS = 11 * 60 * 1000;

describe('Draft with AI limits, drafts running at once', () => {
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

  describe('when the User starts more drafts in 10 minutes than the limit', () => {
    beforeEach(async () => {
      await startApp({ draftsPerTenMinutes: 2 });
      await draftToTheEnd();
      await draftToTheEnd();
      response = await draft();
    });

    it('responds with 429 and the draft_rate_limited code', async () => {
      expect([response.status, await response.json()]).toEqual([429, { code: 'draft_rate_limited' }]);
    });

    it('records no third draft run', async () => {
      expect(await app.db.draftRun.count()).toBe(2);
    });

    describe('and 10 minutes pass', () => {
      beforeEach(async () => {
        app.setClock('2026-01-05T12:10:00.000Z');
        response = await draft();
      });

      it('allows a draft again', () => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('when the User retries until the 10-minute limit is reached', () => {
    beforeEach(async () => {
      await startApp({ draftsPerTenMinutes: 2 });
      const running = await startDraftThatWaitsForStop();
      await running.stop();
      await draftToTheEnd(NEXT_WEEK, { retry: true });
      response = await draft(NEXT_WEEK, { retry: true });
    });

    it('refuses the third, retries counted', () => {
      expect(response.status).toBe(429);
    });
  });

  describe('when the Week and Department already have a draft running', () => {
    let running: Awaited<ReturnType<typeof startDraftThatWaitsForStop>>;

    beforeEach(async () => {
      await startApp();
      running = await startDraftThatWaitsForStop();
      response = await draft();
    });

    afterEach(() => running.stop());

    it('responds with 409 and the draft_in_progress code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'draft_in_progress' }]);
    });

    it('uses up no draft on the refusal', async () => {
      expect(await app.db.draftRun.count()).toBe(1);
    });

    describe('and the running draft is stopped', () => {
      beforeEach(async () => {
        await running.stop();
        response = await draft();
      });

      it('allows a draft again', () => {
        expect(response.status).toBe(200);
      });
    });

    describe('and a different Week is drafted', () => {
      beforeEach(async () => {
        app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, date: '2026-01-20' }]]);
        response = await draft('2026-01-19');
      });

      it('is allowed', () => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('when a draft run never finished and started over 10 minutes ago', () => {
    beforeEach(async () => {
      await startApp();
      const [department] = await app.db.department.findMany({ where: { venueId: venue.id } });
      await app.db.draftRun.create({
        data: {
          venueId: venue.id,
          departmentId: department?.id ?? '',
          userId: OWNER.id,
          weekStart: new Date(`${NEXT_WEEK}T00:00:00Z`),
          startedAt: new Date(Date.parse('2026-01-05T12:00:00.000Z') - ELEVEN_MINUTES_MS),
          model: 'scripted-draft-model',
        },
      });
      response = await draft();
    });

    it('no longer blocks a draft', () => {
      expect(response.status).toBe(200);
    });
  });
});
