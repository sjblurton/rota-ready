import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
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
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const TUESDAY_TO_SATURDAY = [2, 3, 4, 5, 6];

type Body = {
  added: { startsAt: string; endsAt: string }[];
  refused: { startsAt: string; code: string; otherDepartmentShift?: { department: string } }[];
};

const dayShift = (date: string) => ({ startsAt: `${date}T10:00:00.000Z`, endsAt: `${date}T18:00:00.000Z` });
const untilCloseFrom = (date: string) => ({ startsAt: `${date}T15:00:00.000Z`, untilClose: true });

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shift-days', () => {
  let app: TestApp;
  let response: Response;
  let body: Body;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };

  async function daysPath(venueId = ownVenue.id) {
    return `${await firstDepartmentPath(app.db, venueId)}/rotas/${WEEK_START}/shift-days`;
  }

  async function send(shifts: object[], { venueId = ownVenue.id, as = OWNER } = {}) {
    response = await app.request('POST', await daysPath(venueId), { as, body: { shifts } });
    body = (await response.json()) as Body;
  }

  const sams = (...days: object[]) => days.map((day) => ({ staffMemberId: sam.id, ...day }));

  const addedStarts = () => body.added.map(({ startsAt }) => startsAt).toSorted();

  async function storedStarts() {
    const shifts = await app.db.shift.findMany({ orderBy: { startsAt: 'asc' } });
    return shifts.map(({ startsAt }) => startsAt.toISOString());
  }

  type SamsShift = { startsAt: string; endsAt: string; role?: string; departmentId?: string };

  async function createSamsShift({ departmentId, ...shift }: SamsShift) {
    const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, departmentId });
    await createShift(app.db, { rota, staffMemberId: sam.id, ...shift });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when every day is free', () => {
    beforeEach(async () => {
      await send(sams(dayShift('2026-11-17'), dayShift('2026-11-19'), dayShift('2026-11-20')));
    });

    it('responds with 201', () => {
      expect(response.status).toBe(201);
    });

    it('stores a Shift on each day', async () => {
      expect(await storedStarts()).toEqual([
        '2026-11-17T10:00:00.000Z',
        '2026-11-19T10:00:00.000Z',
        '2026-11-20T10:00:00.000Z',
      ]);
    });

    it('records each Shift in the Rota history', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany();
      expect(entries.map(({ kind }) => kind)).toEqual(['shift_added', 'shift_added', 'shift_added']);
    });
  });

  describe('when the Staff Member already works on one of the days', () => {
    beforeEach(async () => {
      await createSamsShift({ startsAt: '2026-11-18T12:00:00.000Z', endsAt: '2026-11-18T14:00:00.000Z' });
      await send(sams(dayShift('2026-11-17'), dayShift('2026-11-18'), dayShift('2026-11-19')));
    });

    it('adds the other days', () => {
      expect(addedStarts()).toEqual(['2026-11-17T10:00:00.000Z', '2026-11-19T10:00:00.000Z']);
    });

    it('names the day that overlaps', () => {
      expect(body.refused).toEqual([{ startsAt: '2026-11-18T10:00:00.000Z', code: 'shift_overlaps' }]);
    });
  });

  describe('when one of the days overlaps a Shift in another Department', () => {
    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Kitchen' });
      await createRole(app.db, { venueId: ownVenue.id, departmentId: kitchen.id, name: 'Chef' });
      await createSamsShift({ ...dayShift('2026-11-18'), role: 'Chef', departmentId: kitchen.id });
      await send(sams(dayShift('2026-11-17'), dayShift('2026-11-18')));
    });

    it('adds the other day and names the Department of the Shift in the way', () => {
      expect([addedStarts(), body.refused]).toEqual([
        ['2026-11-17T10:00:00.000Z'],
        [
          expect.objectContaining({
            code: 'shift_overlaps_other_department',
            otherDepartmentShift: expect.objectContaining({ department: 'Kitchen' }),
          }),
        ],
      ]);
    });
  });

  describe('when a day is Until Close and has no close', () => {
    beforeEach(async () => {
      await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
        as: OWNER,
        body: { weekdays: TUESDAY_TO_SATURDAY, periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      });
      await send(sams(untilCloseFrom('2026-11-16'), untilCloseFrom('2026-11-17')));
    });

    it('adds the open day and names the closed one', () => {
      expect([addedStarts(), body.refused]).toEqual([
        ['2026-11-17T15:00:00.000Z'],
        [{ startsAt: '2026-11-16T15:00:00.000Z', code: 'shift_no_close' }],
      ]);
    });
  });

  describe('when no day can take the Shift', () => {
    beforeEach(async () => {
      await send(sams(untilCloseFrom('2026-11-16'), untilCloseFrom('2026-11-17')));
    });

    it('responds with 201, adding nothing', () => {
      expect([response.status, body.added, body.refused.length]).toEqual([201, [], 2]);
    });

    it('creates no Rota', async () => {
      expect(await app.db.rota.count()).toBe(0);
    });
  });

  describe('when the same request is sent again, as after a lost answer', () => {
    beforeEach(async () => {
      const shifts = sams(dayShift('2026-11-17'), dayShift('2026-11-19'));
      await send(shifts);
      await send(shifts);
    });

    it('lists both days as added', () => {
      expect([addedStarts(), body.refused]).toEqual([['2026-11-17T10:00:00.000Z', '2026-11-19T10:00:00.000Z'], []]);
    });

    it('stores each Shift once', async () => {
      expect(await storedStarts()).toEqual(['2026-11-17T10:00:00.000Z', '2026-11-19T10:00:00.000Z']);
    });
  });

  describe('when the same request arrives twice at once, as from a double tap', () => {
    beforeEach(async () => {
      const shifts = sams(dayShift('2026-11-17'), dayShift('2026-11-19'));
      const path = await daysPath();
      const [first] = await Promise.all([
        app.request('POST', path, { as: OWNER, body: { shifts } }),
        app.request('POST', path, { as: OWNER, body: { shifts } }),
      ]);
      body = (await first.json()) as Body;
    });

    it('stores each Shift once', async () => {
      expect(await storedStarts()).toEqual(['2026-11-17T10:00:00.000Z', '2026-11-19T10:00:00.000Z']);
    });

    it('lists both days as added', () => {
      expect(addedStarts()).toEqual(['2026-11-17T10:00:00.000Z', '2026-11-19T10:00:00.000Z']);
    });
  });

  describe('when a day has a Shift at the same times with other notes', () => {
    beforeEach(async () => {
      await createSamsShift(dayShift('2026-11-17'));
      await send(sams({ ...dayShift('2026-11-17'), notes: 'Cellar delivery' }));
    });

    it('names the day as overlapping', () => {
      expect(body.refused).toEqual([{ startsAt: '2026-11-17T10:00:00.000Z', code: 'shift_overlaps' }]);
    });
  });

  describe("when another Venue's Staff Member is sent through the Owner's Venue", () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      await send([{ staffMemberId: jo.id, ...dayShift('2026-11-17') }]);
    });

    it('responds with 404 and stores no Shift', async () => {
      expect([response.status, body, await app.db.shift.count()]).toEqual([404, { code: 'not_found' }, 0]);
    });
  });

  describe("when the Owner asks for another Venue's Rota", () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      await send([{ staffMemberId: jo.id, ...dayShift('2026-11-17') }], { venueId: otherVenue.id });
    });

    it('responds with 404 and stores no Shift', async () => {
      expect([response.status, body, await app.db.shift.count()]).toEqual([404, { code: 'not_found' }, 0]);
    });
  });

  describe.each([
    ['one day is outside the Week', () => sams(dayShift('2026-11-17'), dayShift('2026-11-23'))],
    ['two entries could overlap each other', () => sams(dayShift('2026-11-17'), dayShift('2026-11-17'))],
    [
      'the entries are for two Staff Members',
      () => [...sams(dayShift('2026-11-17')), { staffMemberId: OWNER.id, ...dayShift('2026-11-18') }],
    ],
    ['no day is sent', () => []],
  ])('when %s', (_case, shifts) => {
    beforeEach(async () => {
      await send(shifts());
    });

    it('responds with 400 and stores no Shift', async () => {
      expect([response.status, body, await app.db.shift.count()]).toEqual([400, { code: 'invalid_request' }, 0]);
    });
  });
});
