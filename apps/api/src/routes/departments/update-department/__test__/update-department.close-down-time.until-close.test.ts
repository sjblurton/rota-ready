import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const MONDAY = 1;
const LAST_WEEK = '2026-11-09';
const NEXT_WEEK = '2026-11-23';

interface RotaShift {
  id: string;
  endsAt: string;
  changed: boolean;
}

describe('PATCH /api/venues/:venueId/departments/:departmentId with the Close-down Time of Until Close Shifts on the Rota', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let lastWeeks: { id: string };
  let nextWeeks: { id: string };

  async function addShift(weekStart: string, body: object) {
    const added = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}/shifts`,
      {
        as: OWNER,
        body,
      },
    );
    return (await added.json()) as { id: string };
  }

  type ShiftOnRotaArguments = { weekStart: string; shiftId: string };

  async function shiftOnRota({ weekStart, shiftId }: ShiftOnRotaArguments) {
    const rota = (await (
      await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`, { as: OWNER })
    ).json()) as {
      shifts: RotaShift[];
    };
    return rota.shifts.find(({ id }) => id === shiftId);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-02T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 60,
    });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
    lastWeeks = await addShift(LAST_WEEK, {
      staffMemberId: sam.id,
      startsAt: '2026-11-09T18:00:00.000Z',
      untilClose: true,
    });
    nextWeeks = await addShift(NEXT_WEEK, {
      staffMemberId: sam.id,
      startsAt: '2026-11-23T18:00:00.000Z',
      untilClose: true,
    });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/publish`, {
      as: OWNER,
    });
    app.setClock('2026-11-16T12:00:00.000Z');
  });

  afterEach(() => app.close());

  describe('when a member of another venue changes it', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
      response = await app.request('PATCH', await firstDepartmentPath(app.db, venue.id), {
        as: OTHER_OWNER,
        body: { closeDownMinutes: 30 },
      });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });

    it("leaves next Week's Shift ending at midnight", async () => {
      expect((await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id }))?.endsAt).toBe(
        '2026-11-24T00:00:00.000Z',
      );
    });
  });

  describe('when the Owner sets it to 30 minutes', () => {
    beforeEach(async () => {
      await app.request('PATCH', await firstDepartmentPath(app.db, venue.id), {
        as: OWNER,
        body: { closeDownMinutes: 30 },
      });
    });

    it("ends next Week's Shift 30 minutes after closing, without making it a Changed Shift", async () => {
      expect(await shiftOnRota({ weekStart: NEXT_WEEK, shiftId: nextWeeks.id })).toMatchObject({
        endsAt: '2026-11-23T23:30:00.000Z',
        changed: false,
      });
    });

    it("keeps the end of last Week's Shift", async () => {
      expect((await shiftOnRota({ weekStart: LAST_WEEK, shiftId: lastWeeks.id }))?.endsAt).toBe(
        '2026-11-10T00:00:00.000Z',
      );
    });
  });
});
