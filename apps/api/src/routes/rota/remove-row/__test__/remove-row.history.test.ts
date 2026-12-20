import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows/:staffMemberId history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let rota: { id: string; venueId: string };
  let sam: { id: string; usualRoleId: string };
  let shift: { id: string };

  function removeSam() {
    return app.request(
      'DELETE',
      `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}/rows/${sam.id}`,
      { as: OWNER },
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Owner removes Sam, who has a Shift', () => {
    beforeEach(async () => {
      response = await removeSam();
    });

    it('saves one entry with Sam and the Shifts removed with the row', async () => {
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          kind: 'row_removed',
          staffMemberId: sam.id,
          before: {
            shifts: [
              {
                shiftId: shift.id,
                staffMemberId: sam.id,
                roleId: sam.usualRoleId,
                ...MONDAY_9_TO_5,
                untilClose: false,
                notes: null,
              },
            ],
          },
          occurredAt: new Date('2026-11-14T10:00:00.000Z'),
        },
      ]);
    });
  });

  describe('when a Shift of Sam has already started', () => {
    beforeEach(async () => {
      app.setClock('2026-11-16T12:00:00.000Z');
      response = await removeSam();
    });

    it('responds with 409', () => {
      expect(response.status).toBe(409);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
