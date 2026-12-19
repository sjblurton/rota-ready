import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let shift: { id: string };

  async function deleteShift(shiftId = shift.id) {
    response = await app.request(
      'DELETE',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts/${shiftId}`,
      { as: OWNER },
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when the Owner deletes a Shift in a Draft Rota, which removes it from the database', () => {
    beforeEach(async () => {
      shift = await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      await deleteShift();
    });

    it('keeps one entry with the values the Shift had, though the Shift is gone', async () => {
      expect(await app.db.shift.count()).toBe(0);
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([
        {
          userId: OWNER.id,
          kind: 'shift_deleted',
          shiftId: shift.id,
          before: { staffMemberId: sam.id, roleId: sam.usualRoleId, ...MONDAY_9_TO_5, untilClose: false, notes: null },
          after: null,
        },
      ]);
    });
  });

  describe('when the Owner deletes a Shift staff were told about', () => {
    beforeEach(async () => {
      shift = await createShift(app.db, {
        rota: await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      await deleteShift();
    });

    it('saves one shift_deleted entry', async () => {
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([{ kind: 'shift_deleted', shiftId: shift.id }]);
    });
  });

  describe('when the Shift does not exist', () => {
    beforeEach(async () => {
      shift = await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      await deleteShift('0b3f3c1e-9f0a-4c0e-8a53-7a1d3c2b4e5f');
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
