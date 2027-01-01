import type { SeenShift } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

type ShiftTimes = { startsAt: string; endsAt: string };

describe('DELETE a Rota row with the Shifts the person saw', () => {
  let app: TestApp;
  let response: Response;
  let rotaPath: string;
  let rota: Awaited<ReturnType<typeof createPublishedRotaFor>>;
  let venueId: string;
  let samId: string;
  let joId: string;
  let monday: SeenShift;
  let tuesday: SeenShift;
  let joWednesday: SeenShift;

  function removeSamHavingSeen(...shifts: SeenShift[]) {
    const seenShifts = shifts.map(({ id, version }) => ({ id, version }));
    return app.request('DELETE', `${rotaPath}/rows/${samId}`, { as: OWNER, body: { seenShifts } });
  }

  function edit(shift: SeenShift, staffMemberId: string, times: ShiftTimes) {
    return app.request('PATCH', `${rotaPath}/shifts/${shift.id}`, {
      as: OWNER,
      body: { staffMemberId, ...times, untilClose: false, roleId: '', notes: 'Count the till' },
    });
  }

  async function samOnRota() {
    const got = await app.request('GET', rotaPath, { as: OWNER });
    const { shifts, rows } = (await got.json()) as {
      shifts: { staffMemberId: string }[];
      rows: { staffMemberId: string }[];
    };
    return {
      shifts: shifts.filter(({ staffMemberId }) => staffMemberId === samId).length,
      rows: rows.filter(({ staffMemberId }) => staffMemberId === samId).length,
    };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' })).id;
    rotaPath = `${await firstDepartmentPath(app.db, venueId)}/rotas/${WEEK_START}`;
    samId = (await createActiveStaffMember(app.db, venueId, SAM)).id;
    joId = (await createActiveStaffMember(app.db, venueId, JO)).id;
    rota = await createPublishedRotaFor(app.db, { venueId, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota, staffMemberId: samId, ...MONDAY_9_TO_5 });
    tuesday = await createShift(app.db, { rota, staffMemberId: samId, ...TUESDAY_9_TO_5 });
    joWednesday = await createShift(app.db, { rota, staffMemberId: joId, ...WEDNESDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when Sam has confirmed a Shift on their Staff Link since', () => {
    beforeEach(async () => {
      const link = await app.request('GET', `/api/venues/${venueId}/staff-members/${samId}/staff-link`, { as: OWNER });
      const { token } = (await link.json()) as { token: string };
      await app.request('POST', `/api/staff-links/${token}/confirm-shifts`, {
        body: { shifts: [{ shiftId: monday.id, shown: { ...MONDAY_9_TO_5, untilClose: false } }] },
      });
      response = await removeSamHavingSeen(monday, tuesday, joWednesday);
    });

    it('removes Sam', () => {
      expect(response.status).toBe(204);
    });

    it('leaves Sam with no Shifts', async () => {
      expect((await samOnRota()).shifts).toBe(0);
    });

    it("takes Sam's row off the Rota", async () => {
      expect((await samOnRota()).rows).toBe(0);
    });
  });

  describe('when a Shift of theirs has been added since', () => {
    beforeEach(async () => {
      response = await removeSamHavingSeen(monday, joWednesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps both their Shifts', async () => {
      expect((await samOnRota()).shifts).toBe(2);
    });

    it('keeps them on the Rota', async () => {
      expect((await samOnRota()).rows).toBe(1);
    });
  });

  describe('when a Shift of theirs has been changed since', () => {
    beforeEach(async () => {
      await edit(monday, samId, MONDAY_9_TO_5);
      response = await removeSamHavingSeen(monday, tuesday, joWednesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps both their Shifts', async () => {
      expect((await samOnRota()).shifts).toBe(2);
    });
  });

  describe('when a Shift has been moved to them since', () => {
    beforeEach(async () => {
      await edit(joWednesday, samId, WEDNESDAY_9_TO_5);
      response = await removeSamHavingSeen(monday, tuesday, joWednesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe("when only someone else's Shift has been changed since", () => {
    beforeEach(async () => {
      await edit(joWednesday, joId, WEDNESDAY_9_TO_5);
      response = await removeSamHavingSeen(monday, tuesday, joWednesday);
    });

    it('removes Sam', () => {
      expect(response.status).toBe(204);
    });

    it('leaves Sam with no Shifts', async () => {
      expect((await samOnRota()).shifts).toBe(0);
    });

    it("takes Sam's row off the Rota", async () => {
      expect((await samOnRota()).rows).toBe(0);
    });
  });

  describe('when a Shift of theirs has been deleted since', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      response = await removeSamHavingSeen(monday, tuesday, joWednesday);
    });

    it('removes Sam', () => {
      expect(response.status).toBe(204);
    });

    it('leaves Sam with no Shifts', async () => {
      expect((await samOnRota()).shifts).toBe(0);
    });

    it("takes Sam's row off the Rota", async () => {
      expect((await samOnRota()).rows).toBe(0);
    });
  });

  describe('when an edit and a removal that has not seen it arrive together', () => {
    let responses: Response[];

    beforeEach(async () => {
      const lock = await app.holdRotaLock(rota.id);
      responses = await lock.releaseInOrder([
        () => edit(monday, samId, MONDAY_9_TO_5),
        () => removeSamHavingSeen(monday, tuesday, joWednesday),
      ]);
    });

    it('saves the edit and then refuses the removal', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });

  describe('when a Role merge and a removal that has not seen it arrive together', () => {
    let responses: Response[];

    beforeEach(async () => {
      const kitchen = await app.db.role.findFirstOrThrow({ where: { venueId, name: SAM.role } });
      const chefs = await createRole(app.db, { venueId, name: 'Chefs' });
      const lock = await app.holdVenueLock(venueId);
      responses = await lock.releaseInOrder([
        () =>
          app.request('POST', `/api/venues/${venueId}/roles/${kitchen.id}/merge`, {
            as: OWNER,
            body: { intoRoleId: chefs.id },
          }),
        () => removeSamHavingSeen(monday, tuesday, joWednesday),
      ]);
    });

    it('merges the Role and then refuses the removal', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });
});
