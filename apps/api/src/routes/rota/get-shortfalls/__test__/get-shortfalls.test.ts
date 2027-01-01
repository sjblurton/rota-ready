import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DepartmentAccessLevel } from '#src/generated/prisma/client.js';
import {
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  createActiveStaffMember,
  createRotaFor,
  createShift,
  moveVenueToPreview,
  moveVenueToPro,
  createManagerFor,
  giveDepartmentAccess,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MANAGER = { id: '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEXT_WEEK = '2026-01-12';
const SUMMER_WEEK = '2026-07-13';
const SETTLE_MS = 500;
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shift-need-shortfalls', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let path: string;
  let shiftNeedId: string;

  async function shortfalls(as = OWNER, weekStart = NEXT_WEEK) {
    response = await app.request('GET', `${path}/rotas/${weekStart}/shift-need-shortfalls`, { as });
  }

  type AddShiftNeedArguments = { startTime: string | null; endTime: string | null; headcount: number };

  async function addShiftNeed({ startTime, endTime, headcount }: AddShiftNeedArguments) {
    const { id } = await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await app.db.shiftNeed.update({
      where: { id },
      data: {
        headcount,
        weekday: 2,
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

  describe('when a Shift Need for three people has one Shift', () => {
    beforeEach(async () => {
      await addShiftNeed({ startTime: '09:00', endTime: '17:00', headcount: 3 });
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

    it('names its Role, date and times', async () => {
      expect([response.status, await response.json()]).toMatchObject([
        200,
        [{ shiftNeedId, date: '2026-01-13', role: 'Chef', startTime: '09:00', endTime: '17:00' }],
      ]);
    });

    it('says how many people short it is', async () => {
      expect(await response.json()).toMatchObject([{ short: 2 }]);
    });
  });

  describe('when a From opening, Until Close Shift Need has no Shift', () => {
    beforeEach(async () => {
      await openTuesdays();
      await addShiftNeed({ startTime: null, endTime: null, headcount: 1 });
      await shortfalls(OWNER, SUMMER_WEEK);
    });

    it("starts at the day's opening time and has no end time", async () => {
      expect(await response.json()).toMatchObject([{ startTime: '11:00', endTime: null }]);
    });
  });

  describe('when a Shift Need falls on a weekday the Department is always closed', () => {
    beforeEach(async () => {
      await openTuesdays();
      await addShiftNeed({ startTime: '09:00', endTime: '17:00', headcount: 1 });
      await app.db.shiftNeed.update({ where: { id: shiftNeedId }, data: { weekday: 3 } });
      await shortfalls();
    });

    it('leaves it out', async () => {
      expect(await response.json()).toEqual([]);
    });
  });

  describe('when a draft of the Week is still saving a Shift', () => {
    let isAnswered: boolean;

    beforeEach(async () => {
      await moveVenueToPreview(app.db, venue.id);
      await createActiveStaffMember(app.db, venue.id, SAM);
      await addShiftNeed({ startTime: '09:00', endTime: '17:00', headcount: 1 });
      const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
      app.answerModel.callToolWith([[() => held, TUESDAY_9_TO_5]]);
      const drafting = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      isAnswered = false;
      const asked = shortfalls().then(() => {
        isAnswered = true;
      });
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      expect(isAnswered).toBe(false);
      release();
      await Promise.all([asked, drafting.text()]);
    });

    it('answers once the Shift is saved, so it is not listed as short', async () => {
      expect(await response.json()).toEqual([]);
    });
  });

  describe('when a Manager who can edit the Department requests it', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, venue.id);
      await createUser(app.db, MANAGER);
      await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
      const department = await firstDepartmentOf(app.db, venue.id);
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: department.id,
        level: DepartmentAccessLevel.edit,
      });
      await shortfalls(MANAGER);
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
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
