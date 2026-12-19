import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const THIS_MONDAY_NOON_TO_8 = { startsAt: '2026-11-23T12:00:00.000Z', endsAt: '2026-11-23T20:00:00.000Z' };

interface CopyResult {
  rota: { shifts: { staffMemberId: string; departmentId: string }[] };
  skippedShifts: number;
}

function rotaPath(venue: { id: string }, department: { id: string }, weekStart = THIS_WEEK) {
  return `/api/venues/${venue.id}/departments/${department.id}/rotas/${weekStart}`;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Kitchen' });
    kitchen = await firstDepartmentOf(app.db, venue);
    bar = await createDepartment(app.db, { venue, name: 'Bar' });
    await createRole(app.db, { venue, name: 'Bartender', department: bar });
    sam = await createActiveStaffMember(app.db, venue, SAM);
    const alex = await createActiveStaffMember(app.db, venue, ALEX);
    await createShift(app.db, {
      rota: await createRotaFor(app.db, { venue, weekStart: LAST_WEEK }),
      staffMember: sam,
      ...LAST_MONDAY_9_TO_5,
    });
    await createShift(app.db, {
      rota: await createRotaFor(app.db, { venue, weekStart: LAST_WEEK, department: bar }),
      staffMember: alex,
      ...LAST_MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe("when the Owner copies last Week into Kitchen's Rota", () => {
    beforeEach(async () => {
      response = await app.request('POST', `${rotaPath(venue, kitchen)}/copy-last-week`, { as: OWNER });
    });

    it("copies only Kitchen's Shifts, into Kitchen", async () => {
      expect(await response.json()).toEqual({
        rota: expect.objectContaining({
          shifts: [expect.objectContaining({ staffMemberId: sam.id, departmentId: kitchen.id })],
        }),
        skippedShifts: 0,
      });
    });

    it("leaves Bar's Rota empty", async () => {
      const barRota = await app.request('GET', rotaPath(venue, bar), { as: OWNER });
      expect(await barRota.json()).toMatchObject({ shifts: [] });
    });
  });

  describe('when Sam already has a Bar Shift this Week where the copy would land', () => {
    beforeEach(async () => {
      await createShift(app.db, {
        rota: await createRotaFor(app.db, { venue, weekStart: THIS_WEEK, department: bar }),
        staffMember: sam,
        ...THIS_MONDAY_NOON_TO_8,
        role: 'Bartender',
      });
      response = await app.request('POST', `${rotaPath(venue, kitchen)}/copy-last-week`, { as: OWNER });
    });

    it('skips the copy that would overlap it', async () => {
      expect((await response.json()) as CopyResult).toEqual({
        rota: expect.objectContaining({ shifts: [] }),
        skippedShifts: 1,
      });
    });
  });

  describe("when Alex's Bar Role from last Week is archived and their usual Role is in Kitchen", () => {
    beforeEach(async () => {
      const cook = await createRole(app.db, { venue, name: 'Cook', department: kitchen });
      await app.db.staffMember.updateMany({ where: { name: ALEX.name }, data: { usualRoleId: cook.id } });
      await app.db.role.updateMany({ where: { departmentId: bar.id }, data: { archivedAt: new Date('2026-11-19') } });
      response = await app.request('POST', `${rotaPath(venue, bar)}/copy-last-week`, { as: OWNER });
    });

    it("leaves the Shift out of Bar's Rota rather than give it a Kitchen Role", async () => {
      expect((await response.json()) as CopyResult).toEqual({
        rota: expect.objectContaining({ shifts: [] }),
        skippedShifts: 1,
      });
    });
  });
});
