import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRole,
  roleFor,
  createRotaFor,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-09';
const THIS_WEEK = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-09T09:00:00.000Z', endsAt: '2026-11-09T17:00:00.000Z' };
const MONDAY_9_TO_5_SHOWN = { ...MONDAY_9_TO_5, untilClose: false };
const MONDAY = 1;

describe('the version of a Shift', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };

  async function rotaPath(weekStart: string) {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`;
  }

  async function versionsOf(weekStart: string) {
    const rota = await app.request('GET', await rotaPath(weekStart), { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { version: number }[] };
    return shifts.map(({ version }) => version);
  }

  async function storedVersion(shift: { id: string }) {
    return (await app.db.shift.findUniqueOrThrow({ where: { id: shift.id } })).version;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when the Owner adds a Shift', () => {
    beforeEach(async () => {
      await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
      const added = await app.request('POST', `${await rotaPath(THIS_WEEK)}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
      });
      expect(added.status).toBe(201);
    });

    it('starts at version 1, which the Rota carries', async () => {
      expect(await versionsOf(THIS_WEEK)).toEqual([1]);
    });
  });

  describe('when the Owner copies last Week', () => {
    beforeEach(async () => {
      await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK }),
        staffMemberId: sam.id,
        ...LAST_MONDAY_9_TO_5,
      });
      const copied = await app.request('POST', `${await rotaPath(THIS_WEEK)}/copy-last-week`, { as: OWNER });
      expect(copied.status).toBe(200);
    });

    it('gives each copied Shift version 1', async () => {
      expect(await versionsOf(THIS_WEEK)).toEqual([1]);
    });
  });

  describe('when Draft with AI saves a Shift', () => {
    beforeEach(async () => {
      await moveVenueToPreview(app.db, venue.id);
      await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
      await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
      app.answerModel.callToolWith([
        [{ staff_member: 's1', date: '2026-11-17', start: '09:00', end: '17:00', role: SAM.role }],
      ]);
      const drafted = await app.request('POST', `${await rotaPath(THIS_WEEK)}/draft`, {
        as: OWNER,
        body: { instructions: null },
      });
      await drafted.text();
    });

    it('gives it version 1', async () => {
      expect(await versionsOf(THIS_WEEK)).toEqual([1]);
    });
  });

  describe('when the Owner changes the times of a Shift', () => {
    let monday: { id: string };

    beforeEach(async () => {
      monday = await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      await app.request('PATCH', `${await rotaPath(THIS_WEEK)}/shifts/${monday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T18:00:00.000Z' },
      });
    });

    it('goes up to version 2', async () => {
      expect(await storedVersion(monday)).toBe(2);
    });
  });

  describe('when the Owner merges the Shift Role into another Role', () => {
    let monday: { id: string };

    beforeEach(async () => {
      const kitchen = await roleFor(app.db, { venueId: venue.id, name: 'Kitchen' });
      const cook = await createRole(app.db, { venueId: venue.id, name: 'Cook' });
      monday = await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
        role: 'Kitchen',
      });
      const merged = await app.request('POST', `/api/venues/${venue.id}/roles/${kitchen.id}/merge`, {
        as: OWNER,
        body: { intoRoleId: cook.id },
      });
      expect(merged.status).toBe(200);
    });

    it('goes up to version 2, because its Role changed', async () => {
      expect(await storedVersion(monday)).toBe(2);
    });
  });

  describe("when the Owner moves a Department's close that an Until Close Shift ends at", () => {
    let monday: { id: string };

    beforeEach(async () => {
      const departmentPath = await firstDepartmentPath(app.db, venue.id);
      await app.request('PUT', `${departmentPath}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '22:00' }] },
      });
      const added = await app.request('POST', `${departmentPath}/rotas/${THIS_WEEK}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-16T18:00:00.000Z', untilClose: true },
      });
      monday = (await added.json()) as { id: string };
      await app.request('PUT', `${departmentPath}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      });
    });

    it('goes up to version 2, because its end moved', async () => {
      expect(await storedVersion(monday)).toBe(2);
    });
  });

  describe('when Sam answers a published Shift and the Owner then sends updates', () => {
    let monday: { id: string };
    let answered: Response;

    beforeEach(async () => {
      await moveVenueToPro(app.db, venue.id);
      monday = await createShift(app.db, {
        rota: await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
        as: OWNER,
      });
      const { token } = (await link.json()) as { token: string };
      answered = await app.request('PUT', `/api/staff-links/${token}/shifts/${monday.id}/response`, {
        body: { response: 'confirmed', shown: MONDAY_9_TO_5_SHOWN },
      });
      await app.request('POST', `${await rotaPath(THIS_WEEK)}/send-updates`, { as: OWNER });
    });

    it('records the answer', () => {
      expect(answered.status).toBe(200);
    });

    it('leaves the version at 1, so the Owner saving what they saw is not refused', async () => {
      const edited = await app.request('PATCH', `${await rotaPath(THIS_WEEK)}/shifts/${monday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, notes: 'Bring keys', version: 1 },
      });
      expect([await storedVersion(monday), edited.status]).toEqual([2, 200]);
    });
  });
});
