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

type StartAppArguments = { draftLimits?: Partial<DraftSettings>; withCover?: boolean };
type DraftArguments = { weekStart?: string; body?: object };

describe('Draft with AI limits, 10-minute burst', () => {
  let app: TestApp;
  let response: Response;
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

  async function draftToTheEnd(draftArguments: DraftArguments = {}) {
    const drafted = await draft(draftArguments);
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
      await startApp({ draftLimits: { draftsPerTenMinutes: 2 } });
      await draftToTheEnd();
      await draftToTheEnd();
      response = await draft();
    });

    it('responds with 429 draft_rate_limited and records no third run', async () => {
      expect([response.status, await response.json(), await app.db.draftRun.count()]).toEqual([
        429,
        { code: 'draft_rate_limited' },
        2,
      ]);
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
      await startApp({ draftLimits: { draftsPerTenMinutes: 2 } });
      const running = await startDraftThatWaitsForStop();
      await running.stop();
      await draftToTheEnd({ body: { retry: true } });
      response = await draft({ body: { retry: true } });
    });

    it('refuses the third, retries counted', () => {
      expect(response.status).toBe(429);
    });
  });
});
