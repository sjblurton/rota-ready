import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const PAT = { name: 'Pat Other', role: 'Bartender', email: 'pat@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

type ShiftOnRota = { id: string; staffMemberId: string };

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

const routes: [string, Method, (shift: ShiftOnRota) => string][] = [
  ['GET the Rota', 'GET', () => ''],
  ['POST a row', 'POST', () => '/rows'],
  ['DELETE a row', 'DELETE', (shift) => `/rows/${shift.staffMemberId}`],
  ['POST a Shift', 'POST', () => '/shifts'],
  ['PATCH a Shift', 'PATCH', (shift) => `/shifts/${shift.id}`],
  ['DELETE a Shift', 'DELETE', (shift) => `/shifts/${shift.id}`],
  ['POST publish', 'POST', () => '/publish'],
  ['POST send-updates', 'POST', () => '/send-updates'],
  ['POST copy-last-week', 'POST', () => '/copy-last-week'],
];

type RotaPathArguments = { venueId: string; departmentId: string; weekStart?: string };

function rotaPath({ venueId, departmentId, weekStart = WEEK_START }: RotaPathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${weekStart}`;
}

describe('/api/venues/:venueId/departments/:departmentId/rotas/:weekStart', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let ownDepartment: { id: string };
  let theirDepartment: { id: string };
  let sam: { id: string };
  let theirShift: ShiftOnRota;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Bar' });
    ownDepartment = await firstDepartmentOf(app.db, ownVenue.id);
    theirDepartment = await firstDepartmentOf(app.db, otherVenue.id);
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    const pat = await createActiveStaffMember(app.db, otherVenue.id, PAT);
    theirShift = await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: otherVenue.id, weekStart: WEEK_START }),
      staffMemberId: pat.id,
      ...MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe.each(routes)(
    "when the Owner sends %s for another Venue's Department under their own Venue",
    (_name, method, path) => {
      beforeEach(async () => {
        const body = method === 'GET' ? {} : { body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 } };
        response = await app.request(
          method,
          `${rotaPath({ venueId: ownVenue.id, departmentId: theirDepartment.id })}${path(theirShift)}`,
          {
            as: OWNER,
            ...body,
          },
        );
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it("leaves the other Venue's Rota without Shifts of the Owner's", async () => {
        expect(
          await app.db.shift.findMany({ where: { departmentId: theirDepartment.id }, select: { id: true } }),
        ).toEqual([{ id: theirShift.id }]);
      });

      it("lists none of the Owner's Staff Members on any Rota", async () => {
        expect(await app.db.rotaRow.count({ where: { staffMemberId: sam.id } })).toBe(0);
      });
    },
  );

  describe.each(routes)("when a member of another Venue sends %s for the Owner's Department", (_name, method, path) => {
    beforeEach(async () => {
      const body = method === 'GET' ? {} : { body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 } };
      response = await app.request(
        method,
        `${rotaPath({ venueId: ownVenue.id, departmentId: ownDepartment.id })}${path(theirShift)}`,
        {
          as: OTHER_OWNER,
          ...body,
        },
      );
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Department id is not a uuid', () => {
    beforeEach(async () => {
      response = await app.request('GET', rotaPath({ venueId: ownVenue.id, departmentId: 'kitchen' }), { as: OWNER });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', rotaPath({ venueId: ownVenue.id, departmentId: ownDepartment.id }));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe("when the Owner opens their own Department's Rota", () => {
    beforeEach(async () => {
      response = await app.request('GET', rotaPath({ venueId: ownVenue.id, departmentId: ownDepartment.id }), {
        as: OWNER,
      });
    });

    it('responds with 200 and a Draft listing Sam, who works one of its Roles', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          weekStart: WEEK_START,
          status: 'draft',
          rows: [{ staffMemberId: sam.id }],
          shifts: [],
          removedShifts: [],
          otherDepartmentShifts: [],
          closedDates: [],
          bankHolidays: [],
          specialDays: [],
          restWarnings: [],
          hours: [{ staffMemberId: sam.id, workedMinutes: 0, targetMinutes: null, maximumMinutes: null }],
          maximumHoursWarnings: [],
          unavailableWarnings: [],
          unavailable: { dates: [], everyWeek: [] },
          closes: expect.any(Array),
          hasEarlierShifts: false,
        },
      ]);
    });
  });
});
