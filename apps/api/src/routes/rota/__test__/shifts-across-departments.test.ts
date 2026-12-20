import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_NOON_TO_8 = { startsAt: '2026-11-16T12:00:00.000Z', endsAt: '2026-11-16T20:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };

interface ShiftBody {
  id: string;
  departmentId: string;
}

type RotaPathArguments = { venueId: string; departmentId: string };

function rotaPath({ venueId, departmentId }: RotaPathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${WEEK_START}`;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let bartender: { id: string };
  let sam: { id: string };
  let alex: { id: string };

  async function shiftIdsOn(departmentId: string) {
    const rota = await app.request('GET', rotaPath({ venueId: venue.id, departmentId }), { as: OWNER });
    return ((await rota.json()) as { shifts: ShiftBody[] }).shifts.map(({ id }) => id);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-10T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    chef = await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
  });

  afterEach(() => app.close());

  describe('when the Owner adds a Shift with a Bar Role from the Kitchen Rota', () => {
    let shift: ShiftBody;

    beforeEach(async () => {
      response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, roleId: bartender.id },
      });
      shift = (await response.json()) as ShiftBody;
    });

    it("responds with 201 and the Shift in its Role's Department", () => {
      expect([response.status, shift.departmentId]).toEqual([201, bar.id]);
    });

    it("puts it on Bar's Rota, not Kitchen's", async () => {
      expect([await shiftIdsOn(bar.id), await shiftIdsOn(kitchen.id)]).toEqual([[shift.id], []]);
    });

    describe('when the Owner changes its Role to a Kitchen one', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          `${rotaPath({ venueId: venue.id, departmentId: bar.id })}/shifts/${shift.id}`,
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...MONDAY_9_TO_5, roleId: chef.id },
          },
        );
      });

      it("keeps it on Bar's Rota", async () => {
        expect([response.status, await shiftIdsOn(bar.id)]).toEqual([200, [shift.id]]);
      });
    });

    describe("when the Owner edits it through Kitchen's Rota", () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts/${shift.id}`,
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...TUESDAY_9_TO_5 },
          },
        );
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });

    describe("when the Owner deletes it through Kitchen's Rota", () => {
      beforeEach(async () => {
        response = await app.request(
          'DELETE',
          `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts/${shift.id}`,
          { as: OWNER },
        );
      });

      it('responds with 404 not_found and keeps the Shift', async () => {
        expect([response.status, await shiftIdsOn(bar.id)]).toEqual([404, [shift.id]]);
      });
    });

    describe('when the Owner adds Sam a Kitchen Shift that overlaps it', () => {
      beforeEach(async () => {
        response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_NOON_TO_8 },
        });
      });

      it("responds with 409, naming Bar and the Bar Shift's times and nothing else", async () => {
        expect([response.status, await response.json()]).toEqual([
          409,
          {
            code: 'shift_overlaps_other_department',
            otherDepartmentShift: { department: 'Bar', ...MONDAY_9_TO_5, untilClose: false },
          },
        ]);
      });

      it('adds nothing to Kitchen', async () => {
        expect(await shiftIdsOn(kitchen.id)).toEqual([]);
      });
    });

    describe("when the Owner moves Sam's Tuesday Kitchen Shift onto it", () => {
      beforeEach(async () => {
        const added = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...TUESDAY_9_TO_5 },
        });
        const tuesday = (await added.json()) as ShiftBody;
        response = await app.request(
          'PATCH',
          `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts/${tuesday.id}`,
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...MONDAY_NOON_TO_8 },
          },
        );
      });

      it('responds with 409 shift_overlaps_other_department', async () => {
        expect([response.status, ((await response.json()) as { code: string }).code]).toEqual([
          409,
          'shift_overlaps_other_department',
        ]);
      });
    });

    describe('when the Owner adds Sam another Bar Shift that overlaps it', () => {
      beforeEach(async () => {
        response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: bar.id })}/shifts`, {
          as: OWNER,
          body: { staffMemberId: sam.id, ...MONDAY_NOON_TO_8, roleId: bartender.id },
        });
      });

      it('responds with 409 shift_overlaps, with no Department named', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_overlaps' }]);
      });
    });
  });

  describe("when the Owner adds Alex a Shift from the Kitchen Rota with Alex's usual Role", () => {
    beforeEach(async () => {
      response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts`, {
        as: OWNER,
        body: { staffMemberId: alex.id, ...MONDAY_9_TO_5 },
      });
    });

    it('puts it in Bar, the Department of Bartender', async () => {
      expect([response.status, ((await response.json()) as ShiftBody).departmentId]).toEqual([201, bar.id]);
    });
  });
});
