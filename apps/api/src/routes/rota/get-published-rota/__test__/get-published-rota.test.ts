import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Waiter', email: 'sam@example.com', phone: '07700 900123' };
const PAT = { name: 'Pat Lee', role: 'Waiter', email: null, phone: null };

describe('GET /api/venues/:venueId/departments/:departmentId/published-rotas/:weekStart', () => {
  let app: TestApp;
  let venue: { id: string };
  let floor: { id: string };
  let path: string;
  let sam: { id: string };
  let pat: { id: string };

  async function read() {
    const response = await app.request('GET', path, { as: MANAGER });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    floor = await firstDepartmentOf(app.db, venue.id);
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: floor.id, level: 'view' });
    path = `/api/venues/${venue.id}/departments/${floor.id}/published-rotas/${WEEK_START}`;
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    pat = await createActiveStaffMember(app.db, venue.id, PAT);
  });

  afterEach(() => app.close());

  describe('when the Week was never opened', () => {
    it('says it is a Draft and saves nothing', async () => {
      const { body } = await read();
      expect([body.status, body.shifts, await app.db.rota.count()]).toEqual(['draft', [], 0]);
    });
  });

  describe('when the Week is a Draft with Shifts', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00Z',
        endsAt: '2026-11-17T17:00:00Z',
      });
    });

    it('says it is a Draft and sends no Shift or Staff Member', async () => {
      const { body } = await read();
      expect([body.status, body.shifts, body.staff]).toEqual(['draft', [], []]);
    });
  });

  describe('when the Week is published and changes were made after staff were told', () => {
    let sent: { id: string };

    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      sent = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00Z',
        endsAt: '2026-11-17T17:00:00Z',
      });
      await app.db.shift.update({ where: { id: sent.id }, data: { response: 'confirmed', notes: 'Bring the keys' } });
      const removed = await createShift(app.db, {
        rota,
        staffMemberId: pat.id,
        startsAt: '2026-11-18T09:00:00Z',
        endsAt: '2026-11-18T17:00:00Z',
      });
      await app.db.shift.update({ where: { id: removed.id }, data: { deletedAt: new Date('2026-11-17T08:00:00Z') } });
      await app.db.shift.update({
        where: { id: sent.id },
        data: { startsAt: new Date('2026-11-17T11:00:00Z'), endsAt: new Date('2026-11-17T19:00:00Z') },
      });
      await createShift(app.db, {
        rota,
        staffMemberId: pat.id,
        startsAt: '2026-11-19T09:00:00Z',
        endsAt: '2026-11-19T17:00:00Z',
        notified: false,
      });
    });

    it('shows the Shifts as staff were last told them, with the answers', async () => {
      const { body } = await read();
      expect(
        (body.shifts as { startsAt: string; response: string }[]).map(({ startsAt, response }) => [startsAt, response]),
      ).toEqual([
        ['2026-11-17T09:00:00.000Z', 'confirmed'],
        ['2026-11-18T09:00:00.000Z', 'pending'],
      ]);
    });

    it('sends no hours, warnings or notes', async () => {
      const { body } = await read();
      const shifts = body.shifts as Record<string, unknown>[];
      expect([Object.keys(body).toSorted(), ...shifts.map((shift) => Object.keys(shift).toSorted())]).toEqual([
        ['bankHolidays', 'closedDates', 'shifts', 'specialDays', 'staff', 'status', 'weekStart'],
        ['endsAt', 'id', 'response', 'role', 'staffMemberId', 'started', 'startsAt', 'untilClose'],
        ['endsAt', 'id', 'response', 'role', 'staffMemberId', 'started', 'startsAt', 'untilClose'],
      ]);
    });

    it('names the Staff Members on those Shifts only by name', async () => {
      const { body } = await read();
      expect(body.staff).toEqual([
        { id: pat.id, name: 'Pat Lee' },
        { id: sam.id, name: 'Sam Jones' },
      ]);
    });
  });

  describe('when a Shift was moved to another Staff Member after staff were told', () => {
    beforeEach(async () => {
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      const told = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00Z',
        endsAt: '2026-11-17T17:00:00Z',
      });
      const cook = await createRole(app.db, { venueId: venue.id, name: 'Cook', departmentId: floor.id });
      await app.db.shift.update({ where: { id: told.id }, data: { staffMemberId: pat.id, roleId: cook.id } });
    });

    it('names the Staff Member who was told, with no Role', async () => {
      const { body } = await read();
      expect(
        (body.shifts as { staffMemberId: string; role: string | null }[]).map(({ staffMemberId, role }) => [
          staffMemberId,
          role,
        ]),
      ).toEqual([[sam.id, null]]);
    });
  });

  describe('when the published Week has Special Days', () => {
    beforeEach(async () => {
      app.setClock('2026-11-10T12:00:00.000Z');
      const departmentPath = await firstDepartmentPath(app.db, venue.id);
      await app.request('PUT', `${departmentPath}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [1, 2, 3, 4], periods: [{ opensAt: '11:00', closesAt: '23:00' }] },
      });
      for (const body of [
        { date: '2026-11-17', note: 'Quiz night', periods: [{ opensAt: '11:00', closesAt: '01:00' }] },
        { date: '2026-11-18', note: null, periods: [] },
      ]) {
        await app.request('POST', `/api/venues/${venue.id}/special-days`, { as: OWNER, body });
      }
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    });

    it("sends each one's date, name and changed times, and nothing else about it", async () => {
      const { body } = await read();
      expect(body.specialDays).toEqual([
        { date: '2026-11-17', name: 'Quiz night', changedPeriods: [{ opensAt: '11:00', closesAt: '01:00' }] },
        { date: '2026-11-18', name: null, changedPeriods: [] },
      ]);
    });
  });

  describe("when the path names another Venue's Department", () => {
    let elsewhere: { id: string };

    beforeEach(async () => {
      const otherOwner = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
      await createUser(app.db, otherOwner);
      const otherVenue = await createVenueFor(app.db, otherOwner.id, { name: 'The Bell' });
      elsewhere = await firstDepartmentOf(app.db, otherVenue.id);
    });

    it('answers 404', async () => {
      const response = await app.request(
        'GET',
        `/api/venues/${venue.id}/departments/${elsewhere.id}/published-rotas/${WEEK_START}`,
        { as: MANAGER },
      );
      expect(response.status).toBe(404);
    });
  });

  describe('when the Manager has no access to the Department', () => {
    let other: { id: string };

    beforeEach(async () => {
      other = await createDepartment(app.db, { venueId: venue.id, name: 'Kitchen' });
      await createRole(app.db, { venueId: venue.id, name: 'Cook', departmentId: other.id });
      await app.db.departmentAccess.deleteMany({});
    });

    it('answers as it does for a Department that does not exist', async () => {
      const unknown = await app.request(
        'GET',
        path.replace(floor.id, () => other.id.replace(/^./, '0')),
        { as: MANAGER },
      );
      const noAccess = await app.request('GET', path, { as: MANAGER });
      expect([noAccess.status, await noAccess.text()]).toEqual([unknown.status, await unknown.text()]);
    });
  });
});
