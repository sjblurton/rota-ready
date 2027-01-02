import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', email: 'other-owner@example.com' };
const EDITOR = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'editor@example.com' };
const WEEK_START = '2026-11-16';
const PAT = { name: 'Pat Lee', role: 'Chef', email: 'pat@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

function onDay(day: number, from: string, to: string) {
  const date = `2026-11-${day}`;
  return { startsAt: `${date}T${from}:00.000Z`, endsAt: `${date}T${to}:00.000Z` };
}

type PathArguments = { venueId: string; departmentId: string; staffMemberId: string };

function recentShiftTimesPath({ venueId, departmentId, staffMemberId }: PathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/staff-members/${staffMemberId}/recent-shift-times`;
}

describe('GET /api/venues/:venueId/departments/:departmentId/staff-members/:staffMemberId/recent-shift-times', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let pat: { id: string };
  let sam: { id: string };
  let kitchenRota: { id: string; venueId: string };

  type AskArguments = { staffMember?: { id: string }; departmentId?: string; as?: typeof OWNER };

  async function ask({ staffMember = pat, departmentId = kitchen.id, as = OWNER }: AskArguments = {}) {
    const path = recentShiftTimesPath({ venueId: venue.id, departmentId, staffMemberId: staffMember.id });
    response = await app.request('GET', path, { as });
  }

  type WorksArguments = { day: number; from: string; to: string; untilClose?: boolean; staffMember?: { id: string } };

  async function works({ day, from, to, untilClose = false, staffMember = pat }: WorksArguments) {
    await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: staffMember.id,
      untilClose,
      ...onDay(day, from, to),
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id,
    );
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    pat = await createActiveStaffMember(app.db, venue.id, PAT);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchenRota = await createRotaFor(app.db, {
      venueId: venue.id,
      weekStart: WEEK_START,
      departmentId: kitchen.id,
    });
  });

  afterEach(() => app.close());

  describe('when Pat has worked three different set times', () => {
    beforeEach(async () => {
      await works({ day: 16, from: '07:00', to: '12:00' });
      await works({ day: 17, from: '15:00', to: '23:00' });
      await works({ day: 18, from: '10:00', to: '18:00' });
      await ask();
    });

    it('offers the two used last, earliest start first, and the later start until close', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          own: true,
          times: [
            { startTime: '10:00', endTime: '18:00' },
            { startTime: '15:00', endTime: '23:00' },
          ],
          closingStartTime: '15:00',
        },
      ]);
    });
  });

  describe('when Pat has worked until close', () => {
    beforeEach(async () => {
      await works({ day: 16, from: '17:00', to: '23:30', untilClose: true });
      await works({ day: 17, from: '10:00', to: '18:00' });
      await ask();
    });

    it('offers until close from the start they used for it', async () => {
      expect(await response.json()).toEqual({
        own: true,
        times: [{ startTime: '10:00', endTime: '18:00' }],
        closingStartTime: '17:00',
      });
    });
  });

  describe('when Sam has no Shifts and Pat has used one time twice and another once', () => {
    beforeEach(async () => {
      await works({ day: 16, from: '10:00', to: '18:00' });
      await works({ day: 17, from: '10:00', to: '18:00' });
      await works({ day: 18, from: '12:00', to: '20:00' });
      await works({ day: 19, from: '15:00', to: '23:00' });
      await works({ day: 20, from: '15:00', to: '23:00' });
      await ask({ staffMember: sam });
    });

    it("offers Sam the Department's two most used times", async () => {
      expect(await response.json()).toEqual({
        own: false,
        times: [
          { startTime: '10:00', endTime: '18:00' },
          { startTime: '15:00', endTime: '23:00' },
        ],
        closingStartTime: '15:00',
      });
    });
  });

  describe('when Pat has only worked in the Kitchen and the Bar is asked', () => {
    beforeEach(async () => {
      await works({ day: 16, from: '10:00', to: '18:00' });
      await ask({ departmentId: bar.id });
    });

    it('offers nothing', async () => {
      expect(await response.json()).toEqual({ own: false, times: [], closingStartTime: null });
    });
  });

  describe("when the Staff Member belongs to another owner's Venue", () => {
    beforeEach(async () => {
      const other = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      await ask({ staffMember: await createActiveStaffMember(app.db, other.id, SAM) });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the owner of another Venue asks', () => {
    beforeEach(async () => {
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      await ask({ as: OTHER_OWNER });
    });

    it('answers 404', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when a Manager with Can edit on the Kitchen asks', () => {
    beforeEach(async () => {
      await createUser(app.db, EDITOR);
      await createManagerFor(app.db, { userId: EDITOR.id, venueId: venue.id });
      await giveDepartmentAccess(app.db, { userId: EDITOR.id, departmentId: kitchen.id, level: 'edit' });
      await works({ day: 16, from: '10:00', to: '18:00' });
      await ask({ as: EDITOR });
    });

    it('answers with the times Pat has worked', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { own: true, times: [{ startTime: '10:00', endTime: '18:00' }], closingStartTime: '10:00' },
      ]);
    });
  });
});
