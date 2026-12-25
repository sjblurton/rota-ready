import type { DiscardPreview } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };

function nineToFive(day: string) {
  return { startsAt: `${day}T09:00:00.000Z`, endsAt: `${day}T17:00:00.000Z` };
}

const MONDAY = nineToFive('2026-11-16');
const TUESDAY = nineToFive('2026-11-17');
const THURSDAY = nineToFive('2026-11-19');

describe('discarding changes when some of them can no longer go back', () => {
  let app: TestApp;
  let venue: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let rotaPath: string;
  let sam: { id: string };
  let jo: { id: string };
  let alex: { id: string };
  let listed: DiscardPreview;

  async function preview() {
    const response = await app.request('GET', `${rotaPath}/discard-changes`, { as: OWNER });
    return (await response.json()) as DiscardPreview;
  }

  async function discard() {
    await app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen: listed.seen } });
  }

  async function deleteShift(shiftId: string) {
    await app.request('DELETE', `${rotaPath}/shifts/${shiftId}`, { as: OWNER });
  }

  async function liveShiftIds() {
    const response = await app.request('GET', rotaPath, { as: OWNER });
    const { shifts } = (await response.json()) as { shifts: { id: string }[] };
    return shifts.map(({ id }) => id);
  }

  function keptReasons() {
    return Object.fromEntries(listed.changes.map(({ shiftId, keptReason }) => [shiftId, keptReason]));
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
  });

  afterEach(() => app.close());

  describe('when one deleted Shift has started since and another has not', () => {
    let monday: { id: string };
    let thursday: { id: string };

    beforeEach(async () => {
      monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
      thursday = await createShift(app.db, { rota, staffMemberId: jo.id, ...THURSDAY });
      await deleteShift(monday.id);
      await deleteShift(thursday.id);
      app.setClock('2026-11-16T09:00:00.000Z');
      listed = await preview();
      await discard();
    });

    it('says the started one stays as it is', () => {
      expect(keptReasons()).toEqual({ [monday.id]: 'shift_started', [thursday.id]: null });
    });

    it('puts back the other one only', async () => {
      expect(await liveShiftIds()).toEqual([thursday.id]);
    });
  });

  describe('when the person a deleted Shift belonged to has been archived', () => {
    let monday: { id: string };

    beforeEach(async () => {
      monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
      await deleteShift(monday.id);
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/archive`, { as: OWNER });
      listed = await preview();
      await discard();
    });

    it('says the Shift stays deleted because they are archived', () => {
      expect(keptReasons()).toEqual({ [monday.id]: 'person_archived' });
    });

    it('brings nothing back', async () => {
      expect(await liveShiftIds()).toEqual([]);
    });
  });

  describe('when the person now works that time in another Department', () => {
    let monday: { id: string };
    let movedTuesday: { id: string };

    beforeEach(async () => {
      monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
      movedTuesday = await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY });
      await deleteShift(monday.id);
      await app.request('PATCH', `${rotaPath}/shifts/${movedTuesday.id}`, {
        as: OWNER,
        body: { staffMemberId: alex.id, ...TUESDAY, untilClose: false },
      });
      const garden = await createDepartment(app.db, { venueId: venue.id, name: 'Garden' });
      const gardenRota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: WEEK_START,
        departmentId: garden.id,
      });
      await createShift(app.db, { rota: gardenRota, staffMemberId: sam.id, ...MONDAY });
      listed = await preview();
      await discard();
    });

    it('says the deleted Shift would clash', () => {
      expect(keptReasons()).toEqual({ [monday.id]: 'shift_clash', [movedTuesday.id]: null });
    });

    it('puts back the rest', async () => {
      expect(await liveShiftIds()).toEqual([movedTuesday.id]);
    });
  });

  describe("when today's close would make a restored Until Close Shift longer than a Shift can be", () => {
    let untilClose: { id: string };
    let thursday: { id: string };

    beforeEach(async () => {
      await app.db.openingPeriod.create({
        data: {
          venueId: venue.id,
          departmentId: rota.departmentId,
          weekday: 1,
          opensAt: new Date('1970-01-01T08:00:00Z'),
          closesAt: new Date('1970-01-01T01:00:00Z'),
        },
      });
      untilClose = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T08:00:00.000Z',
        endsAt: '2026-11-16T22:00:00.000Z',
        untilClose: true,
      });
      thursday = await createShift(app.db, { rota, staffMemberId: jo.id, ...THURSDAY });
      await deleteShift(untilClose.id);
      await deleteShift(thursday.id);
      listed = await preview();
      await discard();
    });

    it('lists the end it was last sent with', () => {
      expect(listed.changes.find(({ shiftId }) => shiftId === untilClose.id)?.lastSent?.endsAt).toBe(
        '2026-11-16T22:00:00.000Z',
      );
    });

    it('puts everything back', async () => {
      expect(await liveShiftIds()).toEqual([untilClose.id, thursday.id]);
    });
  });

  describe('when a Shift that was Until Close was changed to a set end', () => {
    let untilClose: { id: string };

    beforeEach(async () => {
      await app.db.openingPeriod.create({
        data: {
          venueId: venue.id,
          departmentId: rota.departmentId,
          weekday: 1,
          opensAt: new Date('1970-01-01T12:00:00Z'),
          closesAt: new Date('1970-01-01T23:00:00Z'),
        },
      });
      untilClose = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T18:00:00.000Z',
        endsAt: '2026-11-16T22:00:00.000Z',
        untilClose: true,
      });
      await app.request('PATCH', `${rotaPath}/shifts/${untilClose.id}`, {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-11-16T18:00:00.000Z',
          endsAt: '2026-11-16T20:00:00.000Z',
          untilClose: false,
        },
      });
      listed = await preview();
      await discard();
    });

    it("goes back to Until Close, ending at today's close", async () => {
      expect(
        await app.db.shift.findUniqueOrThrow({
          where: { id: untilClose.id },
          select: { untilClose: true, endsAt: true },
        }),
      ).toEqual({ untilClose: true, endsAt: new Date('2026-11-17T00:00:00.000Z') });
    });
  });
});
