import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import {
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  moveVenueToFree,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const FRIDAY = 5;
const SATURDAY = 6;
const EVENING = { opensAt: '17:00', closesAt: '23:00' };
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };

type Venue = { id: string };
type Department = { id: string };
type Role = { id: string };

describe('PUT /api/venues/:venueId/departments/:departmentId/opening-hours with Shift Needs', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let main: Department;
  let bar: Role;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Main', plan: plan.preview });
    main = await firstDepartmentOf(app.db, ownVenue);
    bar = await createRole(app.db, { venue: ownVenue, name: 'Bar', department: main });
    await setUsualDay({ weekdays: [FRIDAY], periods: [LUNCH] });
  });

  afterEach(() => app.close());

  function departmentPath(venue: Venue, department: Department) {
    return `/api/venues/${venue.id}/departments/${department.id}`;
  }

  function setUsualDay(body: object) {
    return app.request('PUT', `${departmentPath(ownVenue, main)}/opening-hours`, { as: OWNER, body });
  }

  function addShiftNeed(body: object) {
    return app.request('POST', `${departmentPath(ownVenue, main)}/shift-needs`, { as: OWNER, body });
  }

  async function shiftNeedTimes() {
    const listed = await app.request('GET', `${departmentPath(ownVenue, main)}/shift-needs`, { as: OWNER });
    const shiftNeeds = (await listed.json()) as ({ id: string } & Record<string, unknown>)[];
    return shiftNeeds.map(({ id: _id, ...times }) => times);
  }

  async function periodsOn(weekday: number) {
    const got = await app.request('GET', `${departmentPath(ownVenue, main)}/opening-hours`, { as: OWNER });
    const { days } = (await got.json()) as { days: { weekday: number; periods: unknown[] }[] };
    return days.find((day) => day.weekday === weekday)?.periods;
  }

  function barFrom(startTime: string | null, endTime: string | null, headcount = 2) {
    return { roleId: bar.id, startTime, endTime, headcount };
  }

  describe('when Friday and Monday already have Shift Needs', () => {
    beforeEach(async () => {
      await addShiftNeed({ weekday: FRIDAY, ...barFrom('12:00', '16:00', 1) });
      await addShiftNeed({ weekday: MONDAY, ...barFrom('09:00', '17:00', 1) });
    });

    describe("when the Owner saves Friday's day with two Shift Needs, one From opening, and copies it to Saturday", () => {
      beforeEach(async () => {
        response = await setUsualDay({
          weekdays: [FRIDAY, SATURDAY],
          periods: [EVENING],
          shiftNeeds: [barFrom('18:00', null), barFrom(null, '22:00', 1)],
        });
      });

      it('responds with 200', () => {
        expect(response.status).toBe(200);
      });

      it("replaces Friday's Shift Needs, puts the same on Saturday and leaves Monday's", async () => {
        expect(await shiftNeedTimes()).toEqual([
          { weekday: MONDAY, ...barFrom('09:00', '17:00', 1) },
          { weekday: FRIDAY, ...barFrom(null, '22:00', 1) },
          { weekday: FRIDAY, ...barFrom('18:00', null) },
          { weekday: SATURDAY, ...barFrom(null, '22:00', 1) },
          { weekday: SATURDAY, ...barFrom('18:00', null) },
        ]);
      });
    });

    describe('when the Owner saves Friday with no Shift Needs', () => {
      beforeEach(async () => {
        await setUsualDay({ weekdays: [FRIDAY], periods: [EVENING], shiftNeeds: [] });
      });

      it("removes Friday's Shift Needs only", async () => {
        expect(await shiftNeedTimes()).toEqual([{ weekday: MONDAY, ...barFrom('09:00', '17:00', 1) }]);
      });
    });

    describe.each([
      ['Free', moveVenueToFree],
      ['Pro', moveVenueToPro],
    ])('when the Venue moves to %s', (_plan, moveVenue) => {
      beforeEach(async () => {
        await moveVenue(app.db, ownVenue);
      });

      describe("and the Owner saves Friday's day with Shift Needs", () => {
        beforeEach(async () => {
          response = await setUsualDay({ weekdays: [FRIDAY], periods: [EVENING], shiftNeeds: [] });
        });

        it('responds with 403 and the not_in_plan code', async () => {
          expect([response.status, await response.json()]).toEqual([403, { code: 'not_in_plan' }]);
        });

        it("keeps Friday's Opening Hours", async () => {
          expect(await periodsOn(FRIDAY)).toEqual([LUNCH]);
        });
      });

      describe("and the Owner saves Friday's Opening Hours alone", () => {
        beforeEach(async () => {
          response = await setUsualDay({ weekdays: [FRIDAY], periods: [EVENING] });
        });

        it('saves them', async () => {
          expect([response.status, await periodsOn(FRIDAY)]).toEqual([200, [EVENING]]);
        });
      });
    });

    describe('when the Owner saves Friday without sending Shift Needs', () => {
      beforeEach(async () => {
        await setUsualDay({ weekdays: [FRIDAY], periods: [EVENING] });
      });

      it('leaves every Shift Need as it was', async () => {
        expect(await shiftNeedTimes()).toEqual([
          { weekday: MONDAY, ...barFrom('09:00', '17:00', 1) },
          { weekday: FRIDAY, ...barFrom('12:00', '16:00', 1) },
        ]);
      });
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      response = await app.request('PUT', `${departmentPath(ownVenue, main)}/opening-hours`, {
        as: OTHER_OWNER,
        body: { weekdays: [FRIDAY], periods: [EVENING], shiftNeeds: [barFrom('18:00', null)] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores no Shift Need', async () => {
      expect(await shiftNeedTimes()).toEqual([]);
    });
  });

  describe("when a Shift Need has another venue's Role", () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER, {
        name: 'The Anchor',
        firstDepartment: 'Main',
        plan: plan.preview,
      });
      const anchorMain = await firstDepartmentOf(app.db, otherVenue);
      const anchorBar = await createRole(app.db, { venue: otherVenue, name: 'Bar', department: anchorMain });
      response = await setUsualDay({
        weekdays: [FRIDAY],
        periods: [EVENING],
        shiftNeeds: [barFrom('18:00', null), { ...barFrom('18:00', null), roleId: anchorBar.id }],
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Friday's lunch as it was", async () => {
      expect(await periodsOn(FRIDAY)).toEqual([LUNCH]);
    });

    it('stores no Shift Need', async () => {
      expect(await shiftNeedTimes()).toEqual([]);
    });
  });

  describe("when a Shift Need has another Department's Role", () => {
    beforeEach(async () => {
      const kitchen = await createDepartment(app.db, { venue: ownVenue, name: 'Kitchen' });
      const chef = await createRole(app.db, { venue: ownVenue, name: 'Chef', department: kitchen });
      response = await setUsualDay({
        weekdays: [FRIDAY],
        periods: [EVENING],
        shiftNeeds: [{ ...barFrom('18:00', null), roleId: chef.id }],
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it("leaves Friday's lunch as it was", async () => {
      expect(await periodsOn(FRIDAY)).toEqual([LUNCH]);
    });
  });

  describe('when a Shift Need has an archived Role', () => {
    beforeEach(async () => {
      const cellar = await createRole(app.db, { venue: ownVenue, name: 'Cellar', department: main });
      await app.db.role.update({ where: { id: cellar.id }, data: { archivedAt: new Date('2026-01-01') } });
      response = await setUsualDay({
        weekdays: [FRIDAY],
        periods: [EVENING],
        shiftNeeds: [{ ...barFrom('18:00', null), roleId: cellar.id }],
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    { case: 'ends when it starts', change: { endTime: '18:00' } },
    { case: 'needs nobody', change: { headcount: 0 } },
    { case: 'has no Role', change: { roleId: '' } },
  ])('when a Shift Need $case', ({ change }) => {
    beforeEach(async () => {
      response = await setUsualDay({
        weekdays: [FRIDAY],
        periods: [EVENING],
        shiftNeeds: [{ ...barFrom('18:00', '23:00'), ...change }],
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });
});
