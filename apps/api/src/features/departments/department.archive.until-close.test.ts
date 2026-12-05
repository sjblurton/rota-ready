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
const MONDAY = 1;
const NEXT_WEEK = '2026-11-23';
const NEXT_MONDAY_18_00 = '2026-11-23T18:00:00.000Z';

describe('POST /api/venues/:venueId/departments/:departmentId/archive with Until Close Shifts', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let shift: { id: string };

  function venuePath(path = '') {
    return `/api/venues/${venue.id}${path}`;
  }

  async function setHours(department: { id: string }, closesAt: string, closeDownMinutes: number) {
    await app.request('PUT', venuePath(`/departments/${department.id}/opening-hours`), {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '17:00', closesAt }] },
    });
    await app.request('PATCH', venuePath(`/departments/${department.id}`), { as: OWNER, body: { closeDownMinutes } });
  }

  async function shiftEnd() {
    const rota = (await (
      await app.request('GET', venuePath(`/departments/${bar.id}/rotas/${NEXT_WEEK}`), { as: OWNER })
    ).json()) as { shifts: { id: string; endsAt: string }[] };
    return rota.shifts.find(({ id }) => id === shift.id)?.endsAt;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-16T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London', firstDepartment: 'Kitchen' });
    kitchen = await firstDepartmentOf(app.db, venue);
    bar = await createDepartment(app.db, venue, 'Bar');
    await setHours(kitchen, '22:00', 30);
    await setHours(bar, '23:00', 60);
    const bartender = await createRole(app.db, venue, 'Bartender', { department: bar });
    const sam = await createActiveStaffMember(app.db, venue, {
      name: 'Sam Jones',
      role: 'Bartender',
      email: 'sam@example.com',
      phone: null,
    });
    const added = await app.request('POST', venuePath(`/rotas/${NEXT_WEEK}/shifts`), {
      as: OWNER,
      body: { staffMemberId: sam.id, startsAt: NEXT_MONDAY_18_00, untilClose: true, roleId: bartender.id },
    });
    shift = (await added.json()) as { id: string };
  });

  afterEach(() => app.close());

  it("ends the Shift at the Kitchen's close while the Kitchen is the first Department", async () => {
    expect(await shiftEnd()).toBe('2026-11-23T22:30:00.000Z');
  });

  describe('when the Owner archives the Kitchen, so the Bar becomes the first Department', () => {
    beforeEach(async () => {
      await app.request('POST', venuePath(`/departments/${kitchen.id}/archive`), { as: OWNER });
    });

    it("moves the Shift to the Bar's close plus its Close-down Time", async () => {
      expect(await shiftEnd()).toBe('2026-11-24T00:00:00.000Z');
    });
  });
});
