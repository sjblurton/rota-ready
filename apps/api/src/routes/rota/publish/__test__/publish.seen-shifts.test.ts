import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createRotaFor,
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

describe('POST publish with the Shifts the person saw', () => {
  let app: TestApp;
  let response: Response;
  let rotaPath: string;
  let monday: { id: string; version: number };
  let tuesday: { id: string; version: number };
  let samId: string;
  let venueId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    await moveVenueToPro(app.db, venue.id);
    venueId = venue.id;
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    samId = (await createActiveStaffMember(app.db, venue.id, SAM)).id;
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    monday = await createShift(app.db, {
      rota: { id: rota.id, venueId: venue.id },
      staffMemberId: samId,
      startsAt: '2026-11-16T09:00:00.000Z',
      endsAt: '2026-11-16T17:00:00.000Z',
    });
    tuesday = await createShift(app.db, {
      rota: { id: rota.id, venueId: venue.id },
      staffMemberId: samId,
      startsAt: '2026-11-17T09:00:00.000Z',
      endsAt: '2026-11-17T17:00:00.000Z',
    });
  });

  afterEach(() => app.close());

  function publishHavingSeen(...shifts: { id: string; version: number }[]) {
    const seenShifts = shifts.map(({ id, version }) => ({ id, version }));
    return app.request('POST', `${rotaPath}/publish`, { as: OWNER, body: { seenShifts } });
  }

  function editMonday() {
    return app.request('PATCH', `${rotaPath}/shifts/${monday.id}`, {
      as: OWNER,
      body: {
        staffMemberId: samId,
        startsAt: '2026-11-16T10:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
        untilClose: false,
        roleId: '',
        notes: '',
      },
    });
  }

  async function readRotaStatus() {
    const rota = await app.request('GET', rotaPath, { as: OWNER });
    return ((await rota.json()) as { status: string }).status;
  }

  describe('when nothing has changed since', () => {
    beforeEach(async () => {
      response = await publishHavingSeen(monday, tuesday);
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('reads as Published', async () => {
      expect(await readRotaStatus()).toBe('published');
    });
  });

  describe('when a Shift has been added since', () => {
    beforeEach(async () => {
      response = await publishHavingSeen(monday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('still reads as a Draft', async () => {
      expect(await readRotaStatus()).toBe('draft');
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when a Shift has been changed since', () => {
    beforeEach(async () => {
      await editMonday();
      response = await publishHavingSeen(monday, tuesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when a Shift has been deleted since', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      response = await publishHavingSeen(monday, tuesday);
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when every Shift has been deleted since', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      await app.request('DELETE', `${rotaPath}/shifts/${tuesday.id}`, { as: OWNER });
      response = await publishHavingSeen(monday, tuesday);
    });

    it('refuses with rota_has_no_shifts, as with no Shifts seen', async () => {
      expect(await response.json()).toEqual({ code: 'rota_has_no_shifts' });
    });
  });

  describe('when someone else has already published', () => {
    beforeEach(async () => {
      await publishHavingSeen(monday, tuesday);
      response = await publishHavingSeen(monday);
    });

    it('refuses with rota_already_published', async () => {
      expect(await response.json()).toEqual({ code: 'rota_already_published' });
    });
  });

  describe('when an edit and a Publish that has not seen it arrive together', () => {
    let responses: Response[];

    beforeEach(async () => {
      const rota = await app.db.rota.findFirstOrThrow();
      const lock = await app.holdRotaLock(rota.id);
      responses = await lock.releaseInOrder([editMonday, () => publishHavingSeen(monday, tuesday)]);
    });

    it('saves the edit and then refuses the Publish', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });

  describe('when a Role merge and a Publish that has not seen it arrive together', () => {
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
        () => publishHavingSeen(monday, tuesday),
      ]);
    });

    it('merges the Role and then refuses the Publish', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    });
  });
});
