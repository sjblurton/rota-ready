import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const PAT = { name: 'Pat Gone', role: 'Kitchen', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

interface CopyResult {
  rota: { rows: { staffMemberId: string }[]; shifts: { staffMemberId: string }[] };
}

describe('Rota Rows of POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let jo: { id: string };

  async function rotaPath(weekStart: string) {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
  });

  afterEach(() => app.close());

  describe('when this Week was opened before last Week listed Sam without Shifts, Jo with one and Pat, who has since left', () => {
    let result: CopyResult;

    beforeEach(async () => {
      await app.request('GET', await rotaPath(THIS_WEEK), { as: OWNER });
      const pat = await createArchivedStaffMember(app.db, venue.id, PAT);
      const lastWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: jo.id, ...LAST_MONDAY_9_TO_5 });
      await app.db.rotaRow.createMany({
        data: [sam, pat].map(({ id }) => ({ rotaId: lastWeek.id, staffMemberId: id })),
      });
      const response = await app.request('POST', `${await rotaPath(THIS_WEEK)}/copy-last-week`, { as: OWNER });
      result = (await response.json()) as CopyResult;
    });

    it('lists Sam and Jo on this Week, and not Pat', () => {
      expect(result.rota.rows.map(({ staffMemberId }) => staffMemberId).toSorted()).toEqual([sam.id, jo.id].toSorted());
    });

    it("copies Jo's Shift", () => {
      expect(result.rota.shifts.map(({ staffMemberId }) => staffMemberId)).toEqual([jo.id]);
    });
  });

  describe('when Sam was removed from last Week, and Pat, who has since left, was too', () => {
    let result: CopyResult;

    beforeEach(async () => {
      await createArchivedStaffMember(app.db, venue.id, PAT);
      const lastWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: jo.id, ...LAST_MONDAY_9_TO_5 });
      const response = await app.request('POST', `${await rotaPath(THIS_WEEK)}/copy-last-week`, { as: OWNER });
      result = (await response.json()) as CopyResult;
    });

    it('lists Sam again with no Shifts, and not Pat', () => {
      expect(result.rota.rows.map(({ staffMemberId }) => staffMemberId).toSorted()).toEqual([sam.id, jo.id].toSorted());
      expect(result.rota.shifts.map(({ staffMemberId }) => staffMemberId)).toEqual([jo.id]);
    });
  });
});
