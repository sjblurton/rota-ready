import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };

describe('POST send-updates with the Shifts the person saw', () => {
  let app: TestApp;
  let response: Response;
  let rotaPath: string;
  let venueId: string;
  let samId: string;
  let monday: { id: string; version: number };
  let tuesday: { id: string; version: number };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    venueId = venue.id;
    await moveVenueToPro(app.db, venueId);
    rotaPath = `${await firstDepartmentPath(app.db, venueId)}/rotas/${WEEK_START}`;
    samId = (await createActiveStaffMember(app.db, venueId, SAM)).id;
    const rota = await createPublishedRotaFor(app.db, { venueId, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota, staffMemberId: samId, ...MONDAY });
    tuesday = await createShift(app.db, { rota, staffMemberId: samId, ...TUESDAY });
  });

  afterEach(() => app.close());

  function sendHavingSeen(...shifts: { id: string; version: number }[]) {
    const seenShifts = shifts.map(({ id, version }) => ({ id, version }));
    return app.request('POST', `${rotaPath}/send-updates`, { as: OWNER, body: { seenShifts } });
  }

  function editMonday() {
    return app.request('PATCH', `${rotaPath}/shifts/${monday.id}`, {
      as: OWNER,
      body: {
        staffMemberId: samId,
        startsAt: '2026-11-16T10:00:00.000Z',
        endsAt: MONDAY.endsAt,
        untilClose: false,
        roleId: '',
        notes: '',
      },
    });
  }

  describe('when nothing has changed since', () => {
    beforeEach(async () => {
      await editMonday();
      response = await sendHavingSeen({ id: monday.id, version: monday.version + 1 }, tuesday);
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('emails Sam the changes', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual([SAM.email]);
    });
  });

  describe('when a Shift has been added since', () => {
    beforeEach(async () => {
      response = await sendHavingSeen(monday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when a Shift has been changed since', () => {
    beforeEach(async () => {
      await editMonday();
      response = await sendHavingSeen(monday, tuesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });

    it('records no sent updates', async () => {
      expect(await app.db.rotaHistoryEntry.count({ where: { kind: 'updates_sent' } })).toBe(0);
    });
  });

  describe('when the person sends again after being refused', () => {
    beforeEach(async () => {
      await editMonday();
      await sendHavingSeen(monday, tuesday);
      response = await sendHavingSeen({ id: monday.id, version: monday.version + 1 }, tuesday);
    });

    it('emails Sam the change', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual([SAM.email]);
    });

    it("puts Monday's new times in the email", () => {
      expect(app.outbox.sent[0]?.text).toContain('10:00–17:00');
    });
  });

  describe('when a Shift has been deleted since', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      response = await sendHavingSeen(monday, tuesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when the person saw the Rota after a Shift was deleted', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      response = await sendHavingSeen(tuesday);
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when Sam has confirmed a Shift from their Staff Link since', () => {
    beforeEach(async () => {
      const link = await app.request('GET', `/api/venues/${venueId}/staff-members/${samId}/staff-link`, { as: OWNER });
      const { token } = (await link.json()) as { token: string };
      await app.request('POST', `/api/staff-links/${token}/confirm-shifts`, {
        body: { shifts: [{ shiftId: tuesday.id, shown: { ...TUESDAY, untilClose: false } }] },
      });
      response = await sendHavingSeen(monday, tuesday);
    });

    it('shows the Owner the answer', async () => {
      const rota = await app.request('GET', rotaPath, { as: OWNER });
      const { shifts } = (await rota.json()) as { shifts: { id: string; response: string }[] };
      expect(shifts.find(({ id }) => id === tuesday.id)?.response).toBe('confirmed');
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when no body is sent, as the web app open during a deploy does', () => {
    beforeEach(async () => {
      await editMonday();
      response = await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });
  });

  describe('when a Role merge and a send that has not seen it arrive together', () => {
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
        () => sendHavingSeen(monday, tuesday),
      ]);
    });

    it('merges the Role and then refuses to send', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });
});
