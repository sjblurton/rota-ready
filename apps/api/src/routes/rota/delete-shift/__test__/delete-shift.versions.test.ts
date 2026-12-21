import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type ShiftLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_6 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T18:00:00.000Z' };

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId versions', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let monday: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function deleteMonday(body?: object) {
    response = await app.request('DELETE', `${await rotaPath()}/shifts/${monday.id}`, {
      as: OWNER,
      ...(body && { body }),
    });
  }

  async function someoneElseEditsMonday() {
    await app.request('PATCH', `${await rotaPath()}/shifts/${monday.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...MONDAY_10_TO_6, version: 1 },
    });
  }

  function mondayIsStillThere() {
    return app.db.shift.count({ where: { id: monday.id, deletedAt: null } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    monday = await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START }),
      staffMemberId: sam.id,
      ...MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe('when the Owner deletes with the version they saw', () => {
    beforeEach(() => deleteMonday({ version: 1 }));

    it('responds with 204 and deletes the Shift', async () => {
      expect([response.status, await mondayIsStillThere()]).toEqual([204, 0]);
    });
  });

  describe('when the Shift changed since the Owner saw it', () => {
    beforeEach(async () => {
      await someoneElseEditsMonday();
      await deleteMonday({ version: 1 });
    });

    it('responds with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps the Shift', async () => {
      expect(await mondayIsStillThere()).toBe(1);
    });
  });

  describe('when the body of a stale delete still carries the saveOverChanges flag an old version of the web app might send', () => {
    beforeEach(async () => {
      await someoneElseEditsMonday();
      await deleteMonday({ version: 1, saveOverChanges: true });
    });

    it('responds with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps the Shift', async () => {
      expect(await mondayIsStillThere()).toBe(1);
    });
  });

  describe('when the request has no body, as the web app sent before it knew about versions', () => {
    beforeEach(async () => {
      await someoneElseEditsMonday();
      await deleteMonday();
    });

    it('responds with 204 and deletes the Shift', async () => {
      expect([response.status, await mondayIsStillThere()]).toEqual([204, 0]);
    });
  });

  describe('when someone else deleted the Shift first', () => {
    beforeEach(async () => {
      await deleteMonday();
      await deleteMonday({ version: 1 });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when a Role merge changes the Shift after the version check but before the delete', () => {
    let lock: ShiftLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdShiftLock(monday.id);
      pending = rotaPath().then((path) =>
        app.request('DELETE', `${path}/shifts/${monday.id}`, { as: OWNER, body: { version: 1 } }),
      );
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.shift.update({ where: { id: monday.id }, data: { notes: 'Merged', version: { increment: 1 } } }),
      );
      response = await pending;
    });

    it('responds with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps the Shift and saves nothing to the Rota History', async () => {
      expect([await mondayIsStillThere(), await app.db.rotaHistoryEntry.count()]).toEqual([1, 0]);
    });
  });
});
