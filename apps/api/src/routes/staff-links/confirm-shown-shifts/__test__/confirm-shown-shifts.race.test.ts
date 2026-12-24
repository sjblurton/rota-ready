import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type RotaLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const THURSDAY = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z', untilClose: false };
const FRIDAY = { startsAt: '2026-11-20T09:00:00.000Z', endsAt: '2026-11-20T17:00:00.000Z', untilClose: false };
const LATER_THURSDAY = { startsAt: '2026-11-19T10:00:00.000Z', endsAt: '2026-11-19T18:00:00.000Z' };

describe('POST /api/staff-links/:token/confirm-shifts at the same time as another change', () => {
  let app: TestApp;
  let token: string;
  let rotaPath: string;
  let thursday: { id: string };
  let friday: { id: string };
  let lock: RotaLock;

  function confirmBoth() {
    return app.request('POST', `/api/staff-links/${token}/confirm-shifts`, {
      body: {
        shifts: [
          { shiftId: thursday.id, shown: THURSDAY },
          { shiftId: friday.id, shown: FRIDAY },
        ],
      },
    });
  }

  function ownerDeletesThursday() {
    return app.request('DELETE', `${rotaPath}/shifts/${thursday.id}`, { as: OWNER });
  }

  function ownerSendsUpdates() {
    return app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
  }

  function storedResponse(shiftId: string) {
    return app.db.shift.findUnique({ where: { id: shiftId }, select: { response: true } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-18T12:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Kitchen',
      email: 'sam@example.com',
      phone: null,
    });
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
      as: OWNER,
    });
    ({ token } = (await link.json()) as { token: string });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    thursday = await createShift(app.db, { rota, staffMemberId: sam.id, ...THURSDAY });
    friday = await createShift(app.db, { rota, staffMemberId: sam.id, ...FRIDAY });
    lock = await app.holdRotaLock(rota.id);
  });

  afterEach(() => app.close());

  describe('when the Owner deletes Thursday first and Sam confirms both after', () => {
    let responses: Response[];

    beforeEach(async () => {
      responses = await lock.releaseInOrder([ownerDeletesThursday, confirmBoth]);
    });

    it('answers both requests with success', () => {
      expect(responses.map(({ status }) => status)).toEqual([204, 200]);
    });

    it('confirms Friday', async () => {
      expect(await storedResponse(friday.id)).toEqual({ response: 'confirmed' });
    });
  });

  describe('when Sam confirms both first and the Owner deletes Thursday after', () => {
    let responses: Response[];

    beforeEach(async () => {
      responses = await lock.releaseInOrder([confirmBoth, ownerDeletesThursday]);
    });

    it('answers both requests with success', () => {
      expect(responses.map(({ status }) => status)).toEqual([200, 204]);
    });

    it('confirms Friday', async () => {
      expect(await storedResponse(friday.id)).toEqual({ response: 'confirmed' });
    });
  });

  describe('when the Owner has moved Thursday and Sam confirms both with the old times', () => {
    beforeEach(async () => {
      await app.db.shift.update({
        where: { id: thursday.id },
        data: { startsAt: new Date(LATER_THURSDAY.startsAt), endsAt: new Date(LATER_THURSDAY.endsAt) },
      });
    });

    describe('when Send Updates takes the Rota first', () => {
      beforeEach(async () => {
        await lock.releaseInOrder([ownerSendsUpdates, confirmBoth]);
      });

      it('leaves Thursday Pending', async () => {
        expect(await storedResponse(thursday.id)).toEqual({ response: 'pending' });
      });

      it('confirms Friday', async () => {
        expect(await storedResponse(friday.id)).toEqual({ response: 'confirmed' });
      });
    });

    describe('when the confirm takes the Rota first', () => {
      beforeEach(async () => {
        await lock.releaseInOrder([confirmBoth, ownerSendsUpdates]);
      });

      it('answers Thursday Pending once Send Updates resets it', async () => {
        expect(await storedResponse(thursday.id)).toEqual({ response: 'pending' });
      });

      it('keeps Friday Confirmed', async () => {
        expect(await storedResponse(friday.id)).toEqual({ response: 'confirmed' });
      });
    });
  });

  describe('when Sam declines Thursday in another tab while the confirm waits', () => {
    let response: Response;

    beforeEach(async () => {
      const confirmed = confirmBoth();
      await lock.waitForBlockedRequest();
      await app.request('PUT', `/api/staff-links/${token}/shifts/${thursday.id}/response`, {
        body: { response: 'declined', declineReason: 'Dentist', shown: THURSDAY },
      });
      await lock.commitAfter(() => Promise.resolve());
      response = await confirmed;
    });

    it('confirms only Friday', async () => {
      expect(await response.json()).toEqual({ confirmedShiftIds: [friday.id] });
    });

    it("keeps Thursday's Cover Request, Seen underneath", async () => {
      expect(await app.db.shift.findUnique({ where: { id: thursday.id } })).toMatchObject({
        response: 'confirmed',
        coverReason: 'Dentist',
      });
    });
  });
});
