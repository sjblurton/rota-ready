import type { SeenShift } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

function chefShift(date: string) {
  return { staff_member: 's1', date, start: '09:00', end: '17:00', role: 'Chef' };
}

describe('Clearing drafted Shifts with the Shifts the person saw', () => {
  let app: TestApp;
  let response: Response;
  let venueId: string;
  let rotaPath: string;
  let samId: string;
  let seen: SeenShift[];

  async function shiftsNow() {
    const rota = await app.request('GET', rotaPath, { as: OWNER });
    return ((await rota.json()) as { shifts: (SeenShift & { startsAt: string })[] }).shifts;
  }

  async function draft(date: string) {
    app.answerModel.callToolWith([[chefShift(date)]]);
    await (await app.request('POST', `${rotaPath}/draft`, { as: OWNER, body: {} })).text();
  }

  function clearHavingSeen() {
    const seenShifts = seen.map(({ id, version }) => ({ id, version }));
    const shiftIds = seenShifts.map(({ id }) => id);
    return app.request('DELETE', `${rotaPath}/drafted-shifts`, { as: OWNER, body: { shiftIds, seenShifts } });
  }

  function addByHand() {
    return app.request('POST', `${rotaPath}/shifts`, {
      as: OWNER,
      body: {
        staffMemberId: samId,
        startsAt: '2026-01-16T09:00:00.000Z',
        endsAt: '2026-01-16T17:00:00.000Z',
        untilClose: false,
        roleId: null,
        notes: null,
      },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' })).id;
    await moveVenueToPreview(app.db, venueId);
    rotaPath = `${await firstDepartmentPath(app.db, venueId)}/rotas/${WEEK_START}`;
    samId = (await createActiveStaffMember(app.db, venueId, SAM)).id;
    await createShiftNeed(app.db, { venueId, roleName: SAM.role });
    await draft('2026-01-13');
    seen = await shiftsNow();
  });

  afterEach(() => app.close());

  describe('when a drafted Shift has been added since', () => {
    beforeEach(async () => {
      await draft('2026-01-14');
      response = await clearHavingSeen();
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('keeps both Shifts', async () => {
      expect(await shiftsNow()).toHaveLength(2);
    });
  });

  describe('when a drafted Shift has been edited since', () => {
    beforeEach(async () => {
      await app.request('PATCH', `${rotaPath}/shifts/${seen[0]?.id ?? ''}`, {
        as: OWNER,
        body: {
          staffMemberId: samId,
          startsAt: '2026-01-13T10:00:00.000Z',
          endsAt: '2026-01-13T17:00:00.000Z',
          untilClose: false,
          roleId: null,
          notes: null,
        },
      });
      response = await clearHavingSeen();
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when a Role merge has changed a drafted Shift since', () => {
    beforeEach(async () => {
      const chef = await app.db.role.findFirstOrThrow({ where: { venueId, name: SAM.role } });
      const cooks = await createRole(app.db, { venueId, name: 'Cooks' });
      await app.request('POST', `/api/venues/${venueId}/roles/${chef.id}/merge`, {
        as: OWNER,
        body: { intoRoleId: cooks.id },
      });
      response = await clearHavingSeen();
    });

    it('keeps the Shift', async () => {
      expect(await shiftsNow()).toHaveLength(1);
    });
  });

  describe('when a Shift has been added by hand since', () => {
    beforeEach(async () => {
      await addByHand();
      response = await clearHavingSeen();
    });

    it('removes the drafted Shift', async () => {
      expect(await response.json()).toEqual({ removedShiftIds: seen.map(({ id }) => id) });
    });

    it('leaves only the Shift added by hand', async () => {
      expect((await shiftsNow()).map(({ startsAt }) => startsAt)).toEqual(['2026-01-16T09:00:00.000Z']);
    });
  });

  describe('when the drafted Shift has been deleted since', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${seen[0]?.id ?? ''}`, { as: OWNER });
      response = await clearHavingSeen();
    });

    it('answers that it removed nothing', async () => {
      expect(await response.json()).toEqual({ removedShiftIds: [] });
    });
  });

  describe('when a Role merge and a clear that has not seen it arrive together', () => {
    let responses: Response[];

    beforeEach(async () => {
      const chef = await app.db.role.findFirstOrThrow({ where: { venueId, name: SAM.role } });
      const cooks = await createRole(app.db, { venueId, name: 'Cooks' });
      const lock = await app.holdVenueLock(venueId);
      responses = await lock.releaseInOrder([
        () =>
          app.request('POST', `/api/venues/${venueId}/roles/${chef.id}/merge`, {
            as: OWNER,
            body: { intoRoleId: cooks.id },
          }),
        clearHavingSeen,
      ]);
    });

    it('merges the Role and then refuses the clear', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });
});
