import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  createActiveStaffMember,
  createRotaFor,
  createShift,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shift-need-shortfalls', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let path: string;
  let shiftNeedId: string;

  async function shortfalls(as = OWNER) {
    response = await app.request('GET', `${path}/rotas/${NEXT_WEEK}/shift-need-shortfalls`, { as });
  }

  async function addShiftNeed(startTime: string | null, endTime: string | null, headcount: number) {
    const { id } = await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await app.db.shiftNeed.update({
      where: { id },
      data: {
        headcount,
        startsAt: startTime === null ? null : new Date(`1970-01-01T${startTime}:00Z`),
        endsAt: endTime === null ? null : new Date(`1970-01-01T${endTime}:00Z`),
      },
    });
    shiftNeedId = id;
  }

  function openTuesdays() {
    return app.request('PUT', `${path}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [2], periods: [{ opensAt: '11:00', closesAt: '23:00' }] },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    path = await firstDepartmentPath(app.db, venue.id);
  });

  afterEach(() => app.close());

  describe('when a Shift Need for two people has one Shift', () => {
    beforeEach(async () => {
      await addShiftNeed('09:00', '17:00', 2);
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        role: SAM.role,
        startsAt: '2026-01-13T09:00:00.000Z',
        endsAt: '2026-01-13T17:00:00.000Z',
      });
      await shortfalls();
    });

    it('names its Role, date and times, and how many people short it is', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [{ shiftNeedId, date: '2026-01-13', role: 'Chef', startTime: '09:00', endTime: '17:00', short: 1 }],
      ]);
    });
  });

  describe('when a From opening, Until Close Shift Need has no Shift', () => {
    beforeEach(async () => {
      await openTuesdays();
      await addShiftNeed(null, null, 1);
      await shortfalls();
    });

    it("starts at the day's opening time and has no end time", async () => {
      expect(await response.json()).toMatchObject([{ startTime: '11:00', endTime: null }]);
    });
  });

  describe('when a Shift Need falls on a weekday the Department is always closed', () => {
    beforeEach(async () => {
      await openTuesdays();
      await addShiftNeed('09:00', '17:00', 1);
      await app.db.shiftNeed.update({ where: { id: shiftNeedId }, data: { weekday: 3 } });
      await shortfalls();
    });

    it('leaves it out', async () => {
      expect(await response.json()).toEqual([]);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Kitchen' });
      await shortfalls(OTHER_OWNER);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });
});
