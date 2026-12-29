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
const OTHER_OWNER = { id: '8c0a1d9b-52f4-4a57-b0f1-6f2f3a4b5c6d', email: 'other@example.com' };
const NEXT_WEEK = '2026-01-12';
const WEEK_AFTER = '2026-01-19';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

function chefShift(date: string) {
  return { staff_member: 's1', date, start: '09:00', end: '17:00', role: 'Chef' };
}

interface RotaBody {
  rows: { staffMemberId: string }[];
  shifts: { id: string; drafted?: true; startsAt: string; version: number }[];
}

describe('Clearing the Shifts still drafted by AI', () => {
  let app: TestApp;
  let response: Response;
  let path: string;
  let venue: { id: string };
  let sam: { id: string };
  let draftedIds: string[];
  let firstDraftedId: string;

  async function rota(weekStart = NEXT_WEEK) {
    return (await (await app.request('GET', `${path}/rotas/${weekStart}`, { as: OWNER })).json()) as RotaBody;
  }

  async function startDates(weekStart = NEXT_WEEK) {
    return (await rota(weekStart)).shifts.map(({ startsAt }) => startsAt.slice(0, 10));
  }

  async function draftWeek(weekStart: string, dates: string[]) {
    app.answerModel.callToolWith([dates.map(chefShift)]);
    await (await app.request('POST', `${path}/rotas/${weekStart}/draft`, { as: OWNER, body: {} })).text();
    return (await rota(weekStart)).shifts.map(({ id }) => id);
  }

  async function addByHand(date: string) {
    await app.request('POST', `${path}/rotas/${NEXT_WEEK}/shifts`, {
      as: OWNER,
      body: {
        staffMemberId: sam.id,
        startsAt: `${date}T09:00:00.000Z`,
        endsAt: `${date}T17:00:00.000Z`,
        untilClose: false,
        roleId: null,
        notes: null,
      },
    });
  }

  function clear(shiftIds: string[], { as = OWNER } = {}) {
    return app.request('DELETE', `${path}/rotas/${NEXT_WEEK}/drafted-shifts`, { as, body: { shiftIds } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    draftedIds = await draftWeek(NEXT_WEEK, ['2026-01-13', '2026-01-14']);
    firstDraftedId = draftedIds[0] ?? '';
  });

  afterEach(() => app.close());

  describe('when the Owner clears a Week the AI drafted', () => {
    beforeEach(async () => {
      response = await clear(draftedIds);
    });

    it('answers with the Shifts it removed', async () => {
      expect(await response.json()).toEqual({ removedShiftIds: draftedIds });
    });

    it('takes them off the Rota', async () => {
      expect(await startDates()).toEqual([]);
    });

    it('keeps Sam on the Rota', async () => {
      expect((await rota()).rows).toEqual([{ staffMemberId: sam.id }]);
    });

    it('saves what it removed in one Rota History entry', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany({ where: { kind: 'shifts_cleared' } });
      expect(entries).toMatchObject([
        {
          userId: OWNER.id,
          before: {
            shifts: [
              { shiftId: draftedIds[0], staffMemberId: sam.id, startsAt: '2026-01-13T09:00:00.000Z' },
              { shiftId: draftedIds[1], staffMemberId: sam.id, startsAt: '2026-01-14T09:00:00.000Z' },
            ],
          },
        },
      ]);
    });

    it('leaves the draft counted as the only one this month', async () => {
      const allowance = await app.request('GET', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER });
      expect(await allowance.json()).toMatchObject({ draftsLeft: 19 });
    });
  });

  describe('when the Owner has since edited one of the drafted Shifts', () => {
    beforeEach(async () => {
      await app.request('PATCH', `${path}/rotas/${NEXT_WEEK}/shifts/${firstDraftedId}`, {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-01-13T10:00:00.000Z',
          endsAt: '2026-01-13T17:00:00.000Z',
          untilClose: false,
          roleId: null,
          notes: null,
        },
      });
      response = await clear(draftedIds);
    });

    it('keeps the edited Shift', async () => {
      expect(await startDates()).toEqual(['2026-01-13']);
    });
  });

  describe('when a Shift is edited while the clear waits for the Rota', () => {
    beforeEach(async () => {
      const { id: rotaId } = await app.db.rota.findFirstOrThrow();
      const lock = await app.holdRotaLock(rotaId);
      const cleared = clear(draftedIds);
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) => tx.shift.update({ where: { id: firstDraftedId }, data: { draftRunId: null } }));
      response = await cleared;
    });

    it('keeps the edited Shift', async () => {
      expect(await startDates()).toEqual(['2026-01-13']);
    });
  });

  describe('when the Week also has a Shift added by hand', () => {
    beforeEach(async () => {
      await addByHand('2026-01-15');
      response = await clear((await rota()).shifts.map(({ id }) => id));
    });

    it("keeps the Owner's Shift", async () => {
      expect(await startDates()).toEqual(['2026-01-15']);
    });
  });

  describe('when a drafted Shift was not in the list the Owner was asked about', () => {
    beforeEach(async () => {
      response = await clear(draftedIds.slice(0, 1));
    });

    it('keeps it', async () => {
      expect(await startDates()).toEqual(['2026-01-14']);
    });
  });

  describe('when a drafted Shift of another Week is listed', () => {
    beforeEach(async () => {
      const otherIds = await draftWeek(WEEK_AFTER, ['2026-01-20']);
      response = await clear([...draftedIds, ...otherIds]);
    });

    it('keeps it', async () => {
      expect(await startDates(WEEK_AFTER)).toEqual(['2026-01-20']);
    });
  });

  describe('when the first drafted Shift has started', () => {
    beforeEach(async () => {
      app.setClock('2026-01-13T09:00:00.000Z');
      response = await clear(draftedIds);
    });

    it('keeps the started Shift', async () => {
      expect(await startDates()).toEqual(['2026-01-13']);
    });
  });

  describe('when the Rota has been Published', () => {
    beforeEach(async () => {
      await app.request('POST', `${path}/rotas/${NEXT_WEEK}/publish`, { as: OWNER });
      response = await clear(draftedIds);
    });

    it('is refused', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
    });

    it('keeps the Shifts', async () => {
      expect(await startDates()).toEqual(['2026-01-13', '2026-01-14']);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Bell', firstDepartment: 'Bar' });
      response = await clear(draftedIds, { as: OTHER_OWNER });
    });

    it('answers 404', () => {
      expect(response.status).toBe(404);
    });

    it('keeps the Shifts', async () => {
      expect(await startDates()).toEqual(['2026-01-13', '2026-01-14']);
    });
  });
});
