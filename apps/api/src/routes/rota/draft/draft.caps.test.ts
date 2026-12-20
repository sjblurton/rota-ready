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
const WEDNESDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-14' };
const THURSDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-15' };
const FRIDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-16' };

function eventNamesIn(body: string) {
  return body.split('\n\n').flatMap((frame) => /^event: (.*)$/m.exec(frame)?.[1] ?? []);
}

type StartAppArguments = { draftLimits?: Partial<DraftSettings>; withCover?: boolean };
type DraftArguments = { weekStart?: string; body?: object };

describe('Draft with AI limits, caps', () => {
  let app: TestApp;
  let response: Response;
  let body: string;
  let venue: { id: string };
  let path: string;

  async function startApp({ draftLimits, withCover = true }: StartAppArguments = {}) {
    app = await startTestApp({ draftLimits: { draftsPerTenMinutes: 100, ...draftLimits } });
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    await createActiveStaffMember(app.db, venue.id, SAM);
    if (withCover) {
      await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    }
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
  }

  function draft({ weekStart = NEXT_WEEK, body = {} }: DraftArguments = {}) {
    return app.request('POST', `${path}/rotas/${weekStart}/draft`, { as: OWNER, body });
  }

  afterEach(() => app.close());

  describe('when the AI proposes more Shifts than the limit', () => {
    beforeEach(async () => {
      await startApp({ draftLimits: { proposalsPerDraft: 2 } });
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
      await startApp({ draftLimits: { proposalsPerDraft: 2 } });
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
