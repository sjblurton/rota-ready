import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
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
const THURSDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-15' };
const FRIDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-16' };
const ELEVEN_MINUTES_MS = 11 * 60 * 1000;

function eventNamesIn(body: string) {
  return body.split('\n\n').flatMap((frame) => /^event: (.*)$/m.exec(frame)?.[1] ?? []);
}

describe('Draft with AI limits', () => {
  let app: TestApp;
  let response: Response;
  let body: string;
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

  describe('when the Department has no Shift Needs and no Published Week', () => {
    beforeEach(async () => {
      await startApp({}, { withCover: false });
      response = await draft();
    });

    it('responds with 409 and the draft_needs_cover code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'draft_needs_cover' }]);
    });

    it('asks the model nothing and records no draft run', async () => {
      expect([app.answerModel.toolCallRequests, await app.db.draftRun.count()]).toEqual([[], 0]);
    });
  });

  describe('when the Department has a Published Week with Shifts but no Shift Needs', () => {
    beforeEach(async () => {
      await startApp({}, { withCover: false });
      const sam = await app.db.staffMember.findFirstOrThrow();
      const published = await createPublishedRotaFor(app.db, venue, '2026-01-05');
      await createShift(app.db, published, sam, {
        startsAt: '2026-01-06T09:00:00.000Z',
        endsAt: '2026-01-06T17:00:00.000Z',
      });
      response = await draft();
    });

    it('can draft', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when a Published Week has no Shifts and there are no Shift Needs', () => {
    beforeEach(async () => {
      await startApp({}, { withCover: false });
      await createPublishedRotaFor(app.db, venue, '2026-01-05');
      response = await draft();
    });

    it('responds with 409 and the draft_needs_cover code', async () => {
      expect(await response.json()).toEqual({ code: 'draft_needs_cover' });
    });
  });

  describe('when the AI proposes more Shifts than the limit', () => {
    beforeEach(async () => {
      await startApp({ proposalsPerDraft: 2 });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5, WEDNESDAY_9_TO_5, THURSDAY_9_TO_5, FRIDAY_9_TO_5]]);
      response = await draft();
      body = await response.text();
    });

    it('streams the Shifts within the limit, then stopped_early', () => {
      expect(eventNamesIn(body)).toEqual(['shift', 'shift', 'stopped_early']);
    });

    it('keeps the Shifts within the limit', async () => {
      expect(await app.db.shift.count()).toBe(2);
    });

    it('records the draft run as stopped early', async () => {
      expect(await app.db.draftRun.findFirstOrThrow()).toMatchObject({ shiftsAdded: 2, outcome: 'stopped_early' });
    });

    it('tells the model it cannot add more', () => {
      expect(app.answerModel.toolCallReplies.at(-1)).toMatchObject({ accepted: false, stop: true });
    });
  });

  describe('when the AI proposes exactly as many Shifts as the limit', () => {
    beforeEach(async () => {
      await startApp({ proposalsPerDraft: 2 });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5, WEDNESDAY_9_TO_5]]);
      response = await draft();
      body = await response.text();
    });

    it('ends as done', () => {
      expect(eventNamesIn(body)).toEqual(['shift', 'shift', 'done']);
    });
  });

  describe('when the AI uses the turns it is given', () => {
    beforeEach(async () => {
      await startApp();
      app.answerModel.callToolWith([[TUESDAY_9_TO_5], [WEDNESDAY_9_TO_5], [THURSDAY_9_TO_5], [FRIDAY_9_TO_5]]);
      response = await draft();
      body = await response.text();
    });

    it('ends with the Shifts of the first three turns kept', async () => {
      expect([eventNamesIn(body), await app.db.shift.count()]).toEqual([['shift', 'shift', 'shift', 'done'], 3]);
    });
  });
});
