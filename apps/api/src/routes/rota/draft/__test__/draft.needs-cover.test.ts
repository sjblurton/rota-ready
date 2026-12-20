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
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

type StartAppArguments = { draftLimits?: Partial<DraftSettings>; withCover?: boolean };
type DraftArguments = { weekStart?: string; body?: object };

describe('Draft with AI limits, cover', () => {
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

  afterEach(() => app.close());

  describe('when the Department has no Shift Needs and no Published Week', () => {
    beforeEach(async () => {
      await startApp({ withCover: false });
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
      await startApp({ withCover: false });
      const sam = await app.db.staffMember.findFirstOrThrow();
      const published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-01-05' });
      await createShift(app.db, {
        rota: published,
        staffMemberId: sam.id,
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
      await startApp({ withCover: false });
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-01-05' });
      response = await draft();
    });

    it('responds with 409 and the draft_needs_cover code', async () => {
      expect(await response.json()).toEqual({ code: 'draft_needs_cover' });
    });
  });
});
