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
const LAST_WEEK = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY = { startsAt: '2026-11-09T09:00:00.000Z', endsAt: '2026-11-09T17:00:00.000Z' };

describe("GET a Rota's lastWeekHasShifts", () => {
  let app: TestApp;
  let venue: { id: string };

  async function lastWeekHasShifts() {
    const path = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const response = await app.request('GET', path, { as: OWNER });
    const body = (await response.json()) as { lastWeekHasShifts: boolean };
    return body.lastWeekHasShifts;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  describe('when last Week has a Shift', () => {
    beforeEach(async () => {
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
    });

    it('is true', async () => {
      expect(await lastWeekHasShifts()).toBe(true);
    });
  });

  describe('when the only Shift last Week belongs to an archived Staff Member', () => {
    beforeEach(async () => {
      const gone = await createArchivedStaffMember(app.db, venue.id, { name: 'Gone', role: 'Kitchen', phone: null });
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota, staffMemberId: gone.id, ...MONDAY });
    });

    it('is false', async () => {
      expect(await lastWeekHasShifts()).toBe(false);
    });
  });
});
