import type { DiscardPreview } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };

function nineToFive(day: string) {
  return { startsAt: `${day}T09:00:00.000Z`, endsAt: `${day}T17:00:00.000Z`, untilClose: false };
}

const MONDAY = nineToFive('2026-11-16');
const TUESDAY = nineToFive('2026-11-17');
const WEDNESDAY = nineToFive('2026-11-18');
const THURSDAY = nineToFive('2026-11-19');
const FRIDAY = nineToFive('2026-11-20');

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/discard-changes', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let rotaPath: string;
  let sam: { id: string };
  let jo: { id: string };
  let alex: { id: string };
  let samsMonday: { id: string };
  let josTuesday: { id: string };
  let alexsWednesday: { id: string };

  async function preview() {
    const listed = await app.request('GET', `${rotaPath}/discard-changes`, { as: OWNER });
    return (await listed.json()) as DiscardPreview;
  }

  async function discard(seen: string, as = OWNER) {
    response = await app.request('POST', `${rotaPath}/discard-changes`, { as, body: { seen } });
  }

  async function editShift(shiftId: string, body: object) {
    await app.request('PATCH', `${rotaPath}/shifts/${shiftId}`, { as: OWNER, body });
  }

  async function rotaNow() {
    const read = await app.request('GET', rotaPath, { as: OWNER });
    return (await read.json()) as {
      rows: { staffMemberId: string }[];
      shifts: { id: string; staffMemberId: string; startsAt: string; changed: boolean }[];
      removedShifts: unknown[];
    };
  }

  function storedAnswers() {
    return app.db.shift.findMany({
      where: { id: { in: [samsMonday.id, josTuesday.id, alexsWednesday.id] } },
      orderBy: { startsAt: 'asc' },
      select: { response: true, respondedAt: true, coverAskedAt: true, coverReason: true },
    });
  }

  async function shownShifts() {
    const { shifts } = await rotaNow();
    return shifts.map(({ id, staffMemberId, startsAt, changed }) => ({ id, staffMemberId, startsAt, changed }));
  }

  async function staffLinkPageOf(staffMemberId: string) {
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    const page = await app.request('GET', `/api/staff-links/${token}`);
    return { token, page: (await page.json()) as object };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
    josTuesday = await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY });
    alexsWednesday = await createShift(app.db, { rota, staffMemberId: alex.id, ...WEDNESDAY });
  });

  afterEach(() => app.close());

  describe('when the Owner has moved, deleted and added Shifts and removed Alex from the Rota', () => {
    let samsPageBefore: object;
    let answersBefore: object;
    let added: { id: string };
    let listed: DiscardPreview;

    beforeEach(async () => {
      const { token } = await staffLinkPageOf(sam.id);
      await app.request('PUT', `/api/staff-links/${token}/shifts/${samsMonday.id}/cover-request`, {
        body: { asking: true, reason: 'Dentist', shown: MONDAY },
      });
      await app.request('POST', `/api/staff-links/${(await staffLinkPageOf(jo.id)).token}/confirm-shifts`, {
        body: { shifts: [{ shiftId: josTuesday.id, shown: TUESDAY }] },
      });
      ({ page: samsPageBefore } = await staffLinkPageOf(sam.id));
      answersBefore = await storedAnswers();
      await editShift(samsMonday.id, { staffMemberId: jo.id, ...THURSDAY });
      await app.request('DELETE', `${rotaPath}/shifts/${josTuesday.id}`, { as: OWNER });
      const addition = await app.request('POST', `${rotaPath}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...FRIDAY },
      });
      added = (await addition.json()) as { id: string };
      await app.request('DELETE', `${rotaPath}/rows/${alex.id}`, { as: OWNER });
      listed = await preview();
    });

    it('lists each unsent change with what it is now and what was last sent', () => {
      const moved = { ...THURSDAY, name: JO.name };
      expect(listed.changes).toEqual(
        expect.arrayContaining([
          { shiftId: samsMonday.id, current: moved, lastSent: { ...MONDAY, name: SAM.name }, keptReason: null },
          { shiftId: josTuesday.id, current: null, lastSent: { ...TUESDAY, name: JO.name }, keptReason: null },
          { shiftId: alexsWednesday.id, current: null, lastSent: { ...WEDNESDAY, name: ALEX.name }, keptReason: null },
          { shiftId: added.id, current: { ...FRIDAY, name: SAM.name }, lastSent: null, keptReason: null },
        ]),
      );
      expect(listed.changes).toHaveLength(4);
    });

    describe('when the Owner discards them', () => {
      beforeEach(async () => {
        app.outbox.sent.length = 0;
        await discard(listed.seen);
      });

      it('responds with 204', () => {
        expect(response.status).toBe(204);
      });

      it('puts the same Shifts back as they were last sent and deletes the added one', async () => {
        expect(await shownShifts()).toEqual([
          { id: samsMonday.id, staffMemberId: sam.id, startsAt: MONDAY.startsAt, changed: false },
          { id: josTuesday.id, staffMemberId: jo.id, startsAt: TUESDAY.startsAt, changed: false },
          { id: alexsWednesday.id, staffMemberId: alex.id, startsAt: WEDNESDAY.startsAt, changed: false },
        ]);
      });

      it('puts Alex back on the Rota', async () => {
        expect((await rotaNow()).rows).toContainEqual(expect.objectContaining({ staffMemberId: alex.id }));
      });

      it('leaves Seen and the Cover Request as they were', async () => {
        expect(await storedAnswers()).toEqual(answersBefore);
      });

      it("leaves Sam's Staff Link as it was", async () => {
        expect((await staffLinkPageOf(sam.id)).page).toEqual(samsPageBefore);
      });

      it('sends no email', () => {
        expect(app.outbox.sent).toEqual([]);
      });

      it('leaves Send Updates with nobody to tell', async () => {
        const sent = await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
        expect(await sent.json()).toEqual({ notifiedBy: 'owner', staffMembers: [] });
      });

      it('saves it in the Rota History', async () => {
        const entry = await app.db.rotaHistoryEntry.findFirstOrThrow({ where: { kind: 'changes_discarded' } });
        expect({ rotaId: entry.rotaId, userId: entry.userId }).toEqual({ rotaId: rota.id, userId: OWNER.id });
      });
    });

    describe('when another Shift changes after the Owner saw the list', () => {
      beforeEach(async () => {
        await editShift(added.id, { staffMemberId: alex.id, ...FRIDAY });
        await discard(listed.seen);
      });

      it('refuses with 409 and the rota_changed_since_seen code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'rota_changed_since_seen' }]);
      });

      it('changes nothing', async () => {
        expect((await shownShifts()).map(({ id }) => id)).toEqual([samsMonday.id, added.id]);
      });
    });

    describe('when the Owner sends updates and then changes a Shift again', () => {
      beforeEach(async () => {
        await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
        await editShift(samsMonday.id, {
          staffMemberId: jo.id,
          ...FRIDAY,
          startsAt: '2026-11-20T18:00:00.000Z',
          endsAt: '2026-11-20T23:00:00.000Z',
        });
        await discard((await preview()).seen);
      });

      it('goes back to what was last sent, not to the first Publish', async () => {
        expect(await shownShifts()).toContainEqual({
          id: samsMonday.id,
          staffMemberId: jo.id,
          startsAt: THURSDAY.startsAt,
          changed: false,
        });
      });
    });

    describe('when a member of another venue discards them', () => {
      beforeEach(async () => {
        await discard(listed.seen, OTHER_OWNER);
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });
    });
  });

  describe('when a member of another venue asks for the list', () => {
    beforeEach(async () => {
      response = await app.request('GET', `${rotaPath}/discard-changes`, { as: OTHER_OWNER });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Rota is a Draft', () => {
    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
      await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...nineToFive('2026-11-23') });
      rotaPath = rotaPath.replace(WEEK_START, '2026-11-23');
      await discard('anything');
    });

    it('refuses with 409 and the rota_not_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_not_published' }]);
    });
  });
});
