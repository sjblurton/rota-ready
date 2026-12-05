import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const SATURDAY_BEFORE = '2026-11-14T10:00:00.000Z';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Gone', role: 'Chef', phone: null };
const PAT = { name: 'Pat Other', role: 'Bartender', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

interface RotaResponse {
  rows: { staffMemberId: string }[];
  shifts: { staffMemberId: string }[];
  removedShifts: { staffMemberId: string; startsAt: string }[];
}

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows/:staffMemberId for an archived Staff Member left with Shifts this Week', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let sam: { id: string };
  let alex: { id: string };

  function rotaPath() {
    return `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
  }

  function removeRow(staffMemberId: string) {
    return app.request('DELETE', `${rotaPath()}/rows/${staffMemberId}`, { as: OWNER });
  }

  async function rotaNow() {
    return (await (await app.request('GET', rotaPath(), { as: OWNER })).json()) as RotaResponse;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(SATURDAY_BEFORE);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London', plan: plan.free });
    kitchen = await firstDepartmentOf(app.db, venue);
    sam = await createActiveStaffMember(app.db, venue, SAM);
    alex = await createArchivedStaffMember(app.db, venue, ALEX);
    rota = await createRotaFor(app.db, venue, WEEK_START);
    await createShift(app.db, rota, sam, MONDAY_9_TO_5);
    await createShift(app.db, rota, alex, MONDAY_9_TO_5);
    await createShift(app.db, rota, alex, WEDNESDAY_9_TO_5);
  });

  afterEach(() => app.close());

  describe("when the Owner removes Alex's leftover row from the Draft Rota", () => {
    beforeEach(async () => {
      response = await removeRow(alex.id);
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only Sam, and only his Shift, on the Rota', async () => {
      expect(await rotaNow()).toMatchObject({
        rows: [{ staffMemberId: sam.id }],
        shifts: [{ staffMemberId: sam.id }],
        removedShifts: [],
      });
    });
  });

  describe('when the Week has ended', () => {
    beforeEach(async () => {
      app.setClock('2026-11-23T00:30:00.000Z');
      response = await removeRow(alex.id);
    });

    it('responds with 409 rota_week_ended', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_week_ended' }]);
    });
  });

  describe("when it is Tuesday of the Week, after Alex's Monday Shift", () => {
    beforeEach(async () => {
      app.setClock('2026-11-17T12:00:00.000Z');
      response = await removeRow(alex.id);
    });

    it('responds with 409 rota_row_shift_started', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_row_shift_started' }]);
    });
  });

  describe('when the Rota is Published', () => {
    beforeEach(async () => {
      await app.request('POST', `${rotaPath()}/publish`, { as: OWNER });
    });

    describe("when the Owner removes Alex's row", () => {
      beforeEach(async () => {
        response = await removeRow(alex.id);
      });

      it('responds with 204', () => {
        expect(response.status).toBe(204);
      });

      it("shows Alex's Monday and Wednesday as Removed Shifts", async () => {
        expect(await rotaNow()).toMatchObject({
          rows: [{ staffMemberId: sam.id }],
          shifts: [{ staffMemberId: sam.id }],
          removedShifts: [
            { staffMemberId: alex.id, startsAt: MONDAY_9_TO_5.startsAt },
            { staffMemberId: alex.id, startsAt: WEDNESDAY_9_TO_5.startsAt },
          ],
        });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(async () => {
          await app.request('POST', `${rotaPath()}/send-updates`, { as: OWNER });
        });

        it('shows no Removed Shifts on the Rota afterwards', async () => {
          expect((await rotaNow()).removedShifts).toEqual([]);
        });
      });
    });
  });

  describe("when the Owner removes another Venue's archived Staff Member", () => {
    beforeEach(async () => {
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor' });
      const pat = await createArchivedStaffMember(app.db, otherVenue, PAT);
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: pat.id } });
      response = await removeRow(pat.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
