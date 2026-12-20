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
const OTHER_OWNER = { id: '7c2d9e4a-1b3f-4a5c-8d6e-9f0a1b2c3d4e', email: 'other@example.com' };
const PREVIOUS_WEEK_START = '2026-11-09';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

interface RotaBody {
  maximumHoursWarnings: { workedMinutes: number }[];
  hours: {
    staffMemberId: string;
    workedMinutes: number;
    targetMinutes: number | null;
    maximumMinutes: number | null;
  }[];
}

type RotaPathArguments = { venueId: string; departmentId: string; weekStart: string };

function rotaPath({ venueId, departmentId, weekStart }: RotaPathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${weekStart}`;
}

describe('GET /api/venues/:venueId/departments/:departmentId/rotas/:weekStart Maximum Hours warnings', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let kitchenRota: { id: string; venueId: string };
  let sam: { id: string };

  async function maximumHoursWarningsOf(departmentId: string) {
    const response = await app.request('GET', rotaPath({ venueId: venue.id, departmentId, weekStart: WEEK_START }), {
      as: OWNER,
    });
    return ((await response.json()) as RotaBody).maximumHoursWarnings;
  }

  async function hoursOf(departmentId: string) {
    const response = await app.request('GET', rotaPath({ venueId: venue.id, departmentId, weekStart: WEEK_START }), {
      as: OWNER,
    });
    return ((await response.json()) as RotaBody).hours;
  }

  async function setSamsMaximum(maximumHours: number | null) {
    await app.request('PUT', `/api/venues/${venue.id}/staff-members/${sam.id}/hours`, {
      as: OWNER,
      body: { targetHours: null, maximumHours },
    });
  }

  async function addKitchenShift(day: string) {
    await createShift(app.db, {
      rota: kitchenRota,
      staffMemberId: sam.id,
      startsAt: `2026-11-${day}T09:00:00.000Z`,
      endsAt: `2026-11-${day}T17:00:00.000Z`,
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-02T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchenRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: kitchen.id });
    await addKitchenShift('16');
    await addKitchenShift('17');
    await addKitchenShift('18');
  });

  afterEach(() => app.close());

  describe('when Sam works 24 hours in the Kitchen with a Maximum of 24', () => {
    beforeEach(async () => {
      await setSamsMaximum(24);
    });

    it('returns no Maximum Hours warnings, but still the 24 hours', async () => {
      expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([]);
      expect((await hoursOf(kitchen.id))[0]?.workedMinutes).toBe(1440);
    });

    describe('and a Sunday Shift last Week ends inside this Week', () => {
      beforeEach(async () => {
        const previousRota = await createRotaFor(app.db, {
          venueId: venue.id,
          weekStart: PREVIOUS_WEEK_START,
          departmentId: kitchen.id,
        });
        await createShift(app.db, {
          rota: previousRota,
          staffMemberId: sam.id,
          startsAt: '2026-11-15T20:00:00.000Z',
          endsAt: '2026-11-16T02:00:00.000Z',
        });
      });

      it('counts it in the Week it starts, so still warns of nothing', async () => {
        expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([]);
      });
    });
  });

  describe('when Sam works 24 hours in the Kitchen with a Maximum of 20', () => {
    beforeEach(async () => {
      await setSamsMaximum(20);
    });

    it("returns Sam's 24 hours, the same as the warning", async () => {
      const [warning] = await maximumHoursWarningsOf(kitchen.id);
      expect(await hoursOf(kitchen.id)).toEqual([
        { staffMemberId: sam.id, workedMinutes: warning?.workedMinutes, targetMinutes: null, maximumMinutes: 1200 },
      ]);
    });

    it('warns that Sam works 24 hours, with no other Department', async () => {
      expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([
        { staffMemberId: sam.id, workedMinutes: 1440, maximumMinutes: 1200, otherDepartments: [] },
      ]);
    });

    describe('and the Owner removes the Maximum', () => {
      beforeEach(async () => {
        await setSamsMaximum(null);
      });

      it('clears the warning', async () => {
        expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([]);
      });
    });
  });

  describe('when Sam works 24 hours in the Kitchen and a 6-hour Draft Shift in the Bar, with a Maximum of 28', () => {
    let barShift: { id: string };

    beforeEach(async () => {
      await setSamsMaximum(28);
      const barRota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START, departmentId: bar.id });
      barShift = await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-20T18:00:00.000Z',
        endsAt: '2026-11-21T00:00:00.000Z',
        role: 'Bartender',
      });
    });

    it("warns on the Kitchen Rota, naming the Bar's 6 hours", async () => {
      expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([
        {
          staffMemberId: sam.id,
          workedMinutes: 1800,
          maximumMinutes: 1680,
          otherDepartments: [{ department: 'Bar', minutes: 360 }],
        },
      ]);
    });

    it('shows the same 30 hours as the warning, on either Department Rota', async () => {
      const expected = [{ staffMemberId: sam.id, workedMinutes: 1800, targetMinutes: null, maximumMinutes: 1680 }];
      expect(await hoursOf(kitchen.id)).toEqual(expected);
      expect(await hoursOf(bar.id)).toEqual(expected);
    });

    it("warns on the Bar Rota, naming the Kitchen's 24 hours", async () => {
      expect(await maximumHoursWarningsOf(bar.id)).toEqual([
        {
          staffMemberId: sam.id,
          workedMinutes: 1800,
          maximumMinutes: 1680,
          otherDepartments: [{ department: 'Kitchen', minutes: 1440 }],
        },
      ]);
    });

    describe('and the Bar Shift is deleted', () => {
      beforeEach(async () => {
        await app.request(
          'DELETE',
          `${rotaPath({ venueId: venue.id, departmentId: bar.id, weekStart: WEEK_START })}/shifts/${barShift.id}`,
          { as: OWNER },
        );
      });

      it('clears the warning', async () => {
        expect(await maximumHoursWarningsOf(kitchen.id)).toEqual([]);
      });
    });
  });

  describe('when the Owner opens a Week that is not saved, with Sam on a Maximum of 4 hours', () => {
    const UNSAVED_WEEK_START = '2026-11-23';

    async function unsavedKitchenWeek() {
      const response = await app.request(
        'GET',
        rotaPath({ venueId: venue.id, departmentId: kitchen.id, weekStart: UNSAVED_WEEK_START }),
        { as: OWNER },
      );
      return (await response.json()) as RotaBody;
    }

    beforeEach(async () => {
      await setSamsMaximum(4);
    });

    it('lists Sam with 0 hours and no Maximum Hours warning', async () => {
      const body = await unsavedKitchenWeek();
      expect(body.hours).toEqual([
        { staffMemberId: sam.id, workedMinutes: 0, targetMinutes: null, maximumMinutes: 240 },
      ]);
      expect(body.maximumHoursWarnings).toEqual([]);
    });

    describe('and Sam works 6 hours in the Bar that Week', () => {
      beforeEach(async () => {
        const barRota = await createRotaFor(app.db, {
          venueId: venue.id,
          weekStart: UNSAVED_WEEK_START,
          departmentId: bar.id,
        });
        await createShift(app.db, {
          rota: barRota,
          staffMemberId: sam.id,
          startsAt: '2026-11-24T12:00:00.000Z',
          endsAt: '2026-11-24T18:00:00.000Z',
          role: 'Bartender',
        });
      });

      it("counts the Bar's 6 hours and warns, as the saved Rota would", async () => {
        const body = await unsavedKitchenWeek();
        expect(body.hours[0]?.workedMinutes).toBe(360);
        expect(body.maximumHoursWarnings).toEqual([
          {
            staffMemberId: sam.id,
            workedMinutes: 360,
            maximumMinutes: 240,
            otherDepartments: [{ department: 'Bar', minutes: 360 }],
          },
        ]);
      });
    });
  });

  describe('when a member of another venue requests it', () => {
    let status: number;

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Swan', timeZone: 'Europe/London' });
      status = (
        await app.request('GET', rotaPath({ venueId: venue.id, departmentId: kitchen.id, weekStart: WEEK_START }), {
          as: OTHER_OWNER,
        })
      ).status;
    });

    it('responds with 404', () => {
      expect(status).toBe(404);
    });
  });
});
