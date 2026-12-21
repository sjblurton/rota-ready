import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type RotaLock, type ShiftLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_6 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T18:00:00.000Z' };
const MONDAY_11_TO_7 = { startsAt: '2026-11-16T11:00:00.000Z', endsAt: '2026-11-16T19:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId versions', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let monday: { id: string };
  let tuesday: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function editShift(shift: { id: string }, body: object) {
    return app.request('PATCH', `${await rotaPath()}/shifts/${shift.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...body },
    });
  }

  async function stored(shift: { id: string }) {
    return app.db.shift.findUniqueOrThrow({ where: { id: shift.id } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
    tuesday = await createShift(app.db, { rota, staffMemberId: sam.id, ...TUESDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Owner saves with the version they saw', () => {
    beforeEach(async () => {
      response = await editShift(monday, { ...MONDAY_10_TO_6, version: 1 });
    });

    it('responds with 200 and the Shift at the next version', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ id: monday.id, version: 2, ...MONDAY_10_TO_6 }),
      ]);
    });

    it('does not change the version of the other Shift', async () => {
      expect(await stored(tuesday)).toMatchObject({ version: 1 });
    });
  });

  describe('when someone else saved the Shift after the Owner opened it', () => {
    beforeEach(async () => {
      await editShift(monday, { ...MONDAY_10_TO_6, version: 1 });
      response = await editShift(monday, { ...MONDAY_11_TO_7, notes: 'Mine', version: 1 });
    });

    it('responds with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it("keeps the first person's change, at the version it had", async () => {
      expect(await stored(monday)).toMatchObject({
        startsAt: new Date(MONDAY_10_TO_6.startsAt),
        notes: null,
        version: 2,
      });
    });

    it('saves only the first change to the Rota History', async () => {
      expect(await app.db.rotaHistoryEntry.count({ where: { kind: 'shift_edited' } })).toBe(1);
    });
  });

  describe('when the Owner chooses to save over the other change', () => {
    beforeEach(async () => {
      await editShift(monday, { ...MONDAY_10_TO_6, version: 1 });
      response = await editShift(monday, { ...MONDAY_11_TO_7, version: 1, saveOverChanges: true });
    });

    it('responds with 200 and the Shift at the next version', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ id: monday.id, version: 3, ...MONDAY_11_TO_7 }),
      ]);
    });

    it('has both edits in the Rota History', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany({
        where: { kind: 'shift_edited' },
        orderBy: { occurredAt: 'asc' },
      });
      expect(entries).toHaveLength(2);
    });
  });

  describe('when the body has no version, as the web app sent before it knew about versions', () => {
    beforeEach(async () => {
      await editShift(monday, { ...MONDAY_10_TO_6 });
      response = await editShift(monday, { ...MONDAY_11_TO_7 });
    });

    it('responds with 200 and saves', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ version: 3, ...MONDAY_11_TO_7 }),
      ]);
    });
  });

  describe('when the body has a version that is not a whole number above zero', () => {
    beforeEach(async () => {
      response = await editShift(monday, { ...MONDAY_10_TO_6, version: 0 });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when the Owner saves the same version of one Shift while someone else saves the other', () => {
    beforeEach(async () => {
      await editShift(tuesday, { ...TUESDAY_9_TO_5, notes: 'Their note', version: 1 });
      response = await editShift(monday, { ...MONDAY_10_TO_6, version: 1 });
    });

    it('responds with 200: changes to different Shifts never clash', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when two saves of the same version reach the Rota at the same moment', () => {
    let lock: RotaLock;
    let responses: Response[];

    beforeEach(async () => {
      lock = await app.holdRotaLock((await stored(monday)).rotaId);
      const path = await rotaPath();
      const save = (times: object) => () =>
        app.request('PATCH', `${path}/shifts/${monday.id}`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...times, version: 1 },
        });
      responses = await lock.releaseInOrder([save(MONDAY_10_TO_6), save(MONDAY_11_TO_7)]);
    });

    it('saves exactly one of them', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });

    it('keeps the one that went first', async () => {
      expect(await stored(monday)).toMatchObject({ startsAt: new Date(MONDAY_10_TO_6.startsAt), version: 2 });
    });
  });

  describe('when a Role merge changes the Shift after the version check but before the save', () => {
    let lock: ShiftLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdShiftLock(monday.id);
      pending = editShift(monday, { ...MONDAY_10_TO_6, version: 1 });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.shift.update({ where: { id: monday.id }, data: { notes: 'Merged', version: { increment: 1 } } }),
      );
      response = await pending;
    });

    it('responds with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('saves none of the edit, in the Shift or the Rota History', async () => {
      expect([await stored(monday), await app.db.rotaHistoryEntry.count()]).toMatchObject([
        { startsAt: new Date(MONDAY_9_TO_5.startsAt), notes: 'Merged', version: 2 },
        0,
      ]);
    });
  });
});
