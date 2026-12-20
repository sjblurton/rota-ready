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

type StartAppArguments = { draftLimits?: Partial<DraftSettings>; withCover?: boolean };
type DraftArguments = { weekStart?: string; body?: object };

describe('Draft with AI limits, monthly', () => {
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

  async function recordFinishedDrafts(count: number) {
    const [department] = await app.db.department.findMany({ where: { venueId: venue.id } });
    await app.db.draftRun.createMany({
      data: Array.from({ length: count }, () => ({
        venueId: venue.id,
        departmentId: department?.id ?? '',
        userId: OWNER.id,
        weekStart: new Date(`${NEXT_WEEK}T00:00:00Z`),
        startedAt: new Date('2026-01-05T12:00:00.000Z'),
        model: 'scripted-draft-model',
        outcome: 'done' as const,
      })),
    });
  }

  afterEach(() => app.close());
  describe('when the Venue has used its drafts this calendar month', () => {
    beforeEach(async () => {
      await startApp({ draftLimits: { draftsPerMonth: 2 } });
      await recordFinishedDrafts(2);
      response = await draft();
    });

    it('responds with 429 draft_rate_limited, without asking the model or recording a third run', async () => {
      expect([
        response.status,
        await response.json(),
        app.answerModel.toolCallRequests.length,
        await app.db.draftRun.count(),
      ]).toEqual([429, { code: 'draft_rate_limited' }, 0, 2]);
    });

    describe('and the clock moves to the 1st of the next month', () => {
      beforeEach(async () => {
        app.setClock('2026-02-01T00:00:00.000Z');
        response = await draft({ weekStart: FEBRUARY_WEEK });
        await response.text();
      });

      it('allows a draft again', () => {
        expect(response.status).toBe(200);
      });
    });

    describe('and the clock is still on the last minute of the month', () => {
      beforeEach(async () => {
        app.setClock('2026-01-31T23:59:00.000Z');
        response = await draft({ weekStart: FEBRUARY_WEEK });
      });

      it('still refuses', () => {
        expect(response.status).toBe(429);
      });
    });

    describe('and another Venue drafts', () => {
      let otherPath: string;

      beforeEach(async () => {
        const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
          name: 'The Anchor',
          firstDepartment: 'Kitchen',
        });
        await moveVenueToPreview(app.db, otherVenue.id);
        otherPath = await firstDepartmentPath(app.db, otherVenue.id);
        await createActiveStaffMember(app.db, otherVenue.id, SAM);
        await createShiftNeed(app.db, { venueId: otherVenue.id, roleName: SAM.role });
        response = await app.request('POST', `${otherPath}/rotas/${NEXT_WEEK}/draft`, {
          as: OTHER_OWNER,
          body: {},
        });
        await response.text();
      });

      it('has its own count', () => {
        expect(response.status).toBe(200);
      });
    });
  });
});
