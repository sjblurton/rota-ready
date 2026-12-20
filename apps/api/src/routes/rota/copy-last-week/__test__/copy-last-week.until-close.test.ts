import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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
const MONDAY = 1;
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };

interface CopyResult {
  rota: { shifts: { startsAt: string; endsAt: string; untilClose: boolean }[] };
  skippedShifts: number;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week with Until Close Shifts', () => {
  let app: TestApp;
  let ownVenue: { id: string };
  let sam: { id: string };
  let result: CopyResult;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when last Monday had an Until Close Shift ending at 23:00, and Monday now closes at 23:00 with an hour to close down', () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T17:00:00.000Z',
        endsAt: '2026-11-16T23:00:00.000Z',
        untilClose: true,
      });
      await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
      });
      const response = await app.request(
        'POST',
        `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${THIS_WEEK}/copy-last-week`,
        {
          as: OWNER,
        },
      );
      result = (await response.json()) as CopyResult;
    });

    it("copies it as Until Close, ending at this Monday's close", () => {
      expect(result.rota.shifts).toEqual([
        expect.objectContaining({
          startsAt: '2026-11-23T17:00:00.000Z',
          endsAt: '2026-11-24T00:00:00.000Z',
          untilClose: true,
        }),
      ]);
    });
  });

  describe("when last Monday had an Until Close Shift, and this Monday's Special Day closes at 21:00", () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T17:00:00.000Z',
        endsAt: '2026-11-16T23:00:00.000Z',
        untilClose: true,
      });
      await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
      });
      await app.request('POST', `/api/venues/${ownVenue.id}/special-days`, {
        as: OWNER,
        body: { date: THIS_WEEK, note: null, periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
      });
      const response = await app.request(
        'POST',
        `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${THIS_WEEK}/copy-last-week`,
        {
          as: OWNER,
        },
      );
      result = (await response.json()) as CopyResult;
    });

    it("copies it as Until Close, ending an hour after the Special Day's close", () => {
      expect(result.rota.shifts).toEqual([
        expect.objectContaining({
          startsAt: '2026-11-23T17:00:00.000Z',
          endsAt: '2026-11-23T22:00:00.000Z',
          untilClose: true,
        }),
      ]);
    });
  });

  describe('when last Monday had an Until Close Shift and Monday now has no Opening Hours', () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T17:00:00.000Z',
        endsAt: '2026-11-16T23:00:00.000Z',
        untilClose: true,
      });
      const response = await app.request(
        'POST',
        `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${THIS_WEEK}/copy-last-week`,
        {
          as: OWNER,
        },
      );
      result = (await response.json()) as CopyResult;
    });

    it('copies no Shift, as it has no close to end at', () => {
      expect(result.rota.shifts).toEqual([]);
    });

    it('counts it as skipped', () => {
      expect(result.skippedShifts).toBe(1);
    });
  });
});
