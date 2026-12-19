import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

interface RotaBody {
  status: string;
  shifts: { id: string; drafted?: true; startsAt: string }[];
}

describe('Shifts drafted by AI', () => {
  let app: TestApp;
  let response: Response;
  let path: string;
  let venue: { id: string };
  let sam: { id: string };

  async function rota(weekStart = NEXT_WEEK) {
    return (await (await app.request('GET', `${path}/rotas/${weekStart}`, { as: OWNER })).json()) as RotaBody;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
    await (await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} })).text();
  });

  afterEach(() => app.close());

  describe('while the Rota is a Draft', () => {
    it('are marked as drafted', async () => {
      expect((await rota()).shifts.map(({ drafted }) => drafted)).toEqual([true]);
    });
  });

  describe('when the Owner moves the Shift', () => {
    beforeEach(async () => {
      const { id } = (await rota()).shifts[0] ?? { id: '' };
      response = await app.request('PATCH', `${path}/rotas/${NEXT_WEEK}/shifts/${id}`, {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-01-13T10:00:00.000Z',
          endsAt: '2026-01-13T17:00:00.000Z',
          untilClose: false,
          roleId: null,
          notes: null,
        },
      });
    });

    it('is accepted', () => {
      expect(response.status).toBe(200);
    });

    it('is no longer marked as drafted', async () => {
      expect((await rota()).shifts.map(({ drafted }) => drafted)).toEqual([undefined]);
    });
  });

  describe('when the Owner Publishes the Week', () => {
    beforeEach(async () => {
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/publish`, { as: OWNER });
    });

    it('are not marked as drafted any more', async () => {
      expect((await rota()).shifts.map(({ drafted }) => drafted)).toEqual([undefined]);
    });
  });

  describe('when the Owner copies last Week into the next', () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, {
        venueId: venue.id,
        weekStart: LAST_WEEK,
        departmentId: (await app.db.department.findFirstOrThrow()).id,
      });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-01-06T09:00:00.000Z',
        endsAt: '2026-01-06T17:00:00.000Z',
      });
      await app.db.shift.deleteMany({ where: { rotaId: { not: lastWeek.id } } });
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/copy-last-week`, { as: OWNER });
    });

    it("copies the Shift as the Owner's own", async () => {
      expect(await rota()).toMatchObject({ shifts: [{ startsAt: '2026-01-13T09:00:00.000Z' }] });
    });

    it('does not mark the copy as drafted', async () => {
      expect((await rota()).shifts.map(({ drafted }) => drafted)).toEqual([undefined]);
    });
  });
});
