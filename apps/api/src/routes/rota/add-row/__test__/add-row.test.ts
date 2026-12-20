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
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const LAST_WEEK = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const PAT = { name: 'Pat Other', role: 'Bartender', email: 'pat@example.com', phone: null };
const LEFT = { name: 'Lee Left', role: 'Chef', phone: null };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let sam: { id: string };

  function rotaPath() {
    return `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
  }

  async function rowsOnRota() {
    const rota = await app.request('GET', rotaPath(), { as: OWNER });
    return ((await rota.json()) as { rows: { staffMemberId: string }[] }).rows;
  }

  function addRow(staffMemberId: unknown, as = OWNER) {
    return app.request('POST', `${rotaPath()}/rows`, { as, body: { staffMemberId } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
  });

  afterEach(() => app.close());

  describe('when the Owner adds Sam', () => {
    beforeEach(async () => {
      response = await addRow(sam.id);
    });

    it('responds with 201 and the row', async () => {
      expect([response.status, await response.json()]).toEqual([201, { staffMemberId: sam.id }]);
    });

    it('lists Sam on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([{ staffMemberId: sam.id }]);
    });

    describe('when the Owner adds Sam again from another tab', () => {
      beforeEach(async () => {
        response = await addRow(sam.id);
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('lists Sam once', async () => {
        expect(await rowsOnRota()).toEqual([{ staffMemberId: sam.id }]);
      });
    });
  });

  describe('when the Owner adds a Staff Member who is archived', () => {
    beforeEach(async () => {
      const left = await createArchivedStaffMember(app.db, venue.id, LEFT);
      response = await addRow(left.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores no Rota for the Week', async () => {
      expect(
        await app.db.rota.count({
          where: { departmentId: kitchen.id, weekStart: new Date(`${WEEK_START}T00:00:00Z`) },
        }),
      ).toBe(0);
    });

    it('lists nobody on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([]);
    });
  });

  describe("when the Owner adds another Venue's Staff Member", () => {
    beforeEach(async () => {
      const pat = await createActiveStaffMember(app.db, otherVenue.id, PAT);
      response = await addRow(pat.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('lists nobody on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([]);
    });
  });

  describe('when the Staff Member id is not a uuid', () => {
    beforeEach(async () => {
      response = await addRow('sam');
    });

    it('responds with 400 invalid_request', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addRow(sam.id, OTHER_OWNER);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('lists nobody on the Rota', async () => {
      expect(await rowsOnRota()).toEqual([]);
    });
  });
});
