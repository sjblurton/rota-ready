import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type RotaLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const TUESDAY_ADDED = '- Tue 17 Nov, 09:00–17:00: new';
const TUESDAY_REMOVED = "- Tue 17 Nov, 09:00–17:00: removed, so you don't need to work it";

describe('DELETE a Shift and POST send-updates on the same Rota at once', () => {
  let app: TestApp;
  let rotaPath: string;
  let tuesday: { id: string };
  let lock: RotaLock;

  function sendUpdates() {
    return app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
  }

  function deleteTuesday() {
    return app.request('DELETE', `${rotaPath}/shifts/${tuesday.id}`, { as: OWNER });
  }

  function emailsToSam() {
    return app.outbox.sent.filter(({ to }) => to === SAM.email).map(({ text }) => text);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    await moveVenueToPro(app.db, venue.id);
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await createShift(app.db, {
      rota,
      staffMemberId: sam.id,
      startsAt: '2026-11-16T09:00:00.000Z',
      endsAt: '2026-11-16T17:00:00.000Z',
    });
    await app.request('POST', `${rotaPath}/publish`, { as: OWNER });
    const added = await app.request('POST', `${rotaPath}/shifts`, {
      as: OWNER,
      body: { staffMemberId: sam.id, startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' },
    });
    tuesday = (await added.json()) as { id: string };
    app.outbox.sent.length = 0;
    lock = await app.holdRotaLock(rota.id);
  });

  afterEach(() => app.close());

  describe("when Send Updates takes the Rota first and the Owner deletes Sam's new Tuesday Shift", () => {
    beforeEach(async () => {
      await lock.releaseInOrder([sendUpdates, deleteTuesday]);
    });

    it('emails Sam once, about the new Tuesday Shift', () => {
      expect(emailsToSam()).toEqual([expect.stringContaining(TUESDAY_ADDED)]);
    });

    describe('when the Owner sends updates again', () => {
      beforeEach(async () => {
        app.outbox.sent.length = 0;
        await sendUpdates();
      });

      it('emails Sam that the Tuesday Shift is removed', () => {
        expect(emailsToSam()).toEqual([expect.stringContaining(TUESDAY_REMOVED)]);
      });
    });
  });

  describe("when the Owner's delete of Sam's new Tuesday Shift takes the Rota first and Send Updates follows", () => {
    beforeEach(async () => {
      await lock.releaseInOrder([deleteTuesday, sendUpdates]);
    });

    it('emails Sam nothing, as the Shift was never sent', () => {
      expect(emailsToSam()).toEqual([]);
    });

    it('stores no Tuesday Shift', async () => {
      expect(await app.db.shift.findUnique({ where: { id: tuesday.id } })).toBeNull();
    });
  });
});
