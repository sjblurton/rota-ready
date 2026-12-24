import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  roleFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const TUESDAY_STARTED = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const THURSDAY = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z' };
const FRIDAY = { startsAt: '2026-11-20T09:00:00.000Z', endsAt: '2026-11-20T17:00:00.000Z' };
const NEXT_MONDAY = { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' };

function shownAs({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  return { startsAt, endsAt, untilClose: false };
}

describe('POST /api/staff-links/:token/confirm-shifts', () => {
  let app: TestApp;
  let venue: { id: string };
  let token: string;
  let sam: { id: string };
  let thisWeek: { id: string; venueId: string };
  let nextWeek: { id: string; venueId: string };
  let started: { id: string };
  let thursday: { id: string };
  let friday: { id: string };
  let nextMonday: { id: string };
  let response: Response;

  function confirm(shifts: { id: string; times: { startsAt: string; endsAt: string } }[], at = token) {
    return app.request('POST', `/api/staff-links/${at}/confirm-shifts`, {
      body: { shifts: shifts.map(({ id, times }) => ({ shiftId: id, shown: shownAs(times) })) },
    });
  }

  function stored(shiftId: string) {
    return app.db.shift.findUniqueOrThrow({ where: { id: shiftId }, select: { response: true, respondedAt: true } });
  }

  async function linkOf(staffMemberId: string, venueId: string) {
    const link = await app.request('GET', `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    return ((await link.json()) as { token: string }).token;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_NOON);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Kitchen',
      email: 'sam@example.com',
      phone: null,
    });
    token = await linkOf(sam.id, venue.id);
    thisWeek = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
    nextWeek = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
    started = await createShift(app.db, { rota: thisWeek, staffMemberId: sam.id, ...TUESDAY_STARTED });
    thursday = await createShift(app.db, { rota: thisWeek, staffMemberId: sam.id, ...THURSDAY });
    friday = await createShift(app.db, { rota: thisWeek, staffMemberId: sam.id, ...FRIDAY });
    nextMonday = await createShift(app.db, { rota: nextWeek, staffMemberId: sam.id, ...NEXT_MONDAY });
  });

  afterEach(() => app.close());

  describe("when Sam confirms this Week's Thursday and Friday Shifts", () => {
    beforeEach(async () => {
      response = await confirm([
        { id: thursday.id, times: THURSDAY },
        { id: friday.id, times: FRIDAY },
      ]);
    });

    it('responds with 200 and both Shift ids', async () => {
      const { confirmedShiftIds } = (await response.json()) as { confirmedShiftIds: string[] };
      expect([response.status, confirmedShiftIds.toSorted()]).toEqual([200, [thursday.id, friday.id].toSorted()]);
    });

    it('stores both as Confirmed with the time Sam answered', async () => {
      expect([await stored(thursday.id), await stored(friday.id)]).toEqual([
        { response: 'confirmed', respondedAt: new Date(WEDNESDAY_NOON) },
        { response: 'confirmed', respondedAt: new Date(WEDNESDAY_NOON) },
      ]);
    });

    it("leaves next Week's Shift Pending", async () => {
      expect(await stored(nextMonday.id)).toMatchObject({ response: 'pending' });
    });

    it('shows the Owner both Shifts as Confirmed on the Rota', async () => {
      const rota = await app.request('GET', `/api/venues/${venue.id}/departments`, { as: OWNER });
      const [{ id: departmentId }] = (await rota.json()) as [{ id: string }];
      const week = await app.request('GET', `/api/venues/${venue.id}/departments/${departmentId}/rotas/2026-11-16`, {
        as: OWNER,
      });
      const { shifts } = (await week.json()) as { shifts: { id: string; response: string }[] };
      expect(
        shifts
          .filter(({ response }) => response === 'confirmed')
          .map(({ id }) => id)
          .toSorted(),
      ).toEqual([thursday.id, friday.id].toSorted());
    });
  });

  describe('when Sam has asked for cover on Thursday and sends it with Friday', () => {
    beforeEach(async () => {
      await app.db.shift.update({
        where: { id: thursday.id },
        data: {
          response: 'confirmed',
          respondedAt: new Date(WEDNESDAY_NOON),
          coverAskedAt: new Date(WEDNESDAY_NOON),
          coverReason: 'Dentist',
        },
      });
      response = await confirm([
        { id: thursday.id, times: THURSDAY },
        { id: friday.id, times: FRIDAY },
      ]);
    });

    it('confirms only Friday', async () => {
      expect(await response.json()).toEqual({ confirmedShiftIds: [friday.id] });
    });

    it("keeps Thursday's Cover Request", async () => {
      expect(
        await app.db.shift.findUniqueOrThrow({
          where: { id: thursday.id },
          select: { response: true, coverReason: true },
        }),
      ).toEqual({ response: 'confirmed', coverReason: 'Dentist' });
    });
  });

  describe('when a Shift that started is sent with Friday', () => {
    beforeEach(async () => {
      response = await confirm([
        { id: started.id, times: TUESDAY_STARTED },
        { id: friday.id, times: FRIDAY },
      ]);
    });

    it('confirms only Friday', async () => {
      expect(await response.json()).toEqual({ confirmedShiftIds: [friday.id] });
    });

    it('leaves the Shift that started Pending', async () => {
      expect(await stored(started.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe('when Sam sends the times Thursday had before Send Updates changed it', () => {
    beforeEach(async () => {
      const later = { startsAt: '2026-11-19T10:00:00.000Z', endsAt: '2026-11-19T18:00:00.000Z' };
      await app.db.shift.update({
        where: { id: thursday.id },
        data: {
          startsAt: new Date(later.startsAt),
          endsAt: new Date(later.endsAt),
          notifiedStartsAt: new Date(later.startsAt),
          notifiedEndsAt: new Date(later.endsAt),
        },
      });
      response = await confirm([
        { id: thursday.id, times: THURSDAY },
        { id: friday.id, times: FRIDAY },
      ]);
    });

    it('confirms only Friday', async () => {
      expect(await response.json()).toEqual({ confirmedShiftIds: [friday.id] });
    });

    it('leaves Thursday Pending', async () => {
      expect(await stored(thursday.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when Sam sends Jo's Shift with Friday", () => {
    let jos: { id: string };

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, {
        name: 'Jo Bloggs',
        role: 'Floor',
        email: 'jo@example.com',
        phone: null,
      });
      jos = await createShift(app.db, { rota: thisWeek, staffMemberId: jo.id, ...THURSDAY });
      response = await confirm([
        { id: jos.id, times: THURSDAY },
        { id: friday.id, times: FRIDAY },
      ]);
    });

    it('confirms only Friday', async () => {
      expect(await response.json()).toEqual({ confirmedShiftIds: [friday.id] });
    });

    it("leaves Jo's Shift Pending", async () => {
      expect(await stored(jos.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when another venue's Shift is sent through Sam's Staff Link", () => {
    let theirs: { id: string };

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const pat = await createActiveStaffMember(app.db, otherVenue.id, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      const rota = await createPublishedRotaFor(app.db, { venueId: otherVenue.id, weekStart: '2026-11-16' });
      theirs = await createShift(app.db, { rota, staffMemberId: pat.id, ...THURSDAY });
      response = await confirm([{ id: theirs.id, times: THURSDAY }]);
    });

    it('confirms nothing', async () => {
      expect([response.status, await response.json()]).toEqual([200, { confirmedShiftIds: [] }]);
    });

    it("leaves the other venue's Shift Pending", async () => {
      expect(await stored(theirs.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when another venue's Staff Link confirms Sam's Shifts", () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const pat = await createActiveStaffMember(app.db, otherVenue.id, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      await roleFor(app.db, { venueId: otherVenue.id, name: 'Bar' });
      const link = await app.request('GET', `/api/venues/${otherVenue.id}/staff-members/${pat.id}/staff-link`, {
        as: OTHER_OWNER,
      });
      const { token: patsToken } = (await link.json()) as { token: string };
      response = await confirm([{ id: friday.id, times: FRIDAY }], patsToken);
    });

    it("confirms nothing and leaves Sam's Shift Pending", async () => {
      expect([await response.json(), (await stored(friday.id)).response]).toEqual([
        { confirmedShiftIds: [] },
        'pending',
      ]);
    });
  });

  describe.each([
    { scenario: 'the token is unknown', body: { shifts: [{ shiftId: crypto.randomUUID(), shown: shownAs(FRIDAY) }] } },
    { scenario: 'the token is unknown and the body is not valid', body: { shifts: 'all' } },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('POST', '/api/staff-links/not-a-real-token/confirm-shifts', { body });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when Sam sends no Shifts', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/confirm-shifts`, { body: { shifts: [] } });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when Sam has been archived', () => {
    beforeEach(async () => {
      await app.db.staffMember.update({
        where: { id: sam.id },
        data: { archivedAt: new Date(WEDNESDAY_NOON), email: null },
      });
      response = await confirm([{ id: friday.id, times: FRIDAY }]);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
