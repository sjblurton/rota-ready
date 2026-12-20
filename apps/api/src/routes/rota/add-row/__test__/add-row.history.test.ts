import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const LEFT = { name: 'Lee Left', role: 'Chef', phone: null };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let sam: { id: string };

  function addRow(staffMemberId: string) {
    return app.request('POST', `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}/rows`, {
      as: OWNER,
      body: { staffMemberId },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when the Owner adds Sam, who is not on the Week yet', () => {
    beforeEach(async () => {
      response = await addRow(sam.id);
    });

    it('saves one entry with the User, the time, the Rota and Sam', async () => {
      const rota = await app.db.rota.findFirstOrThrow({ where: { weekStart: new Date(`${WEEK_START}T00:00:00Z`) } });
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          kind: 'row_added',
          staffMemberId: sam.id,
          occurredAt: new Date('2026-11-14T10:00:00.000Z'),
        },
      ]);
    });

    describe('when the Owner adds Sam again', () => {
      beforeEach(async () => {
        response = await addRow(sam.id);
      });

      it('saves no second entry, since nothing changed', async () => {
        expect(await app.db.rotaHistoryEntry.count()).toBe(1);
      });
    });
  });

  describe('when the Owner adds a Staff Member who is archived', () => {
    beforeEach(async () => {
      response = await addRow((await createArchivedStaffMember(app.db, venue.id, LEFT)).id);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
