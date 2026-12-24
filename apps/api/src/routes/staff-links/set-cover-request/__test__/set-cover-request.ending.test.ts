import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const THURSDAY_10_AM = '2026-11-19T10:00:00.000Z';
const WEEK_START = '2026-11-16';
const THURSDAY_9_TO_5 = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z' };
const SHOWN = { ...THURSDAY_9_TO_5, untilClose: false };

type CoverRequestPathArguments = { token: string; shiftId: string };

function coverRequestPath({ token, shiftId }: CoverRequestPathArguments) {
  return `/api/staff-links/${token}/shifts/${shiftId}/cover-request`;
}

function storedShift(app: TestApp, shiftId: string) {
  return app.db.shift.findUnique({
    where: { id: shiftId },
    select: { staffMemberId: true, response: true, declineReason: true, coverAskedAt: true, coverReason: true },
  });
}

describe('PUT /api/staff-links/:token/shifts/:shiftId/cover-request', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let jo: { id: string };
  let token: string;
  let rotaPath: string;
  let published: { id: string; venueId: string };
  let thursday: { id: string };

  const ask = (body: object, shiftId = thursday.id) =>
    app.request('PUT', coverRequestPath({ token, shiftId }), { body });
  const ownersShift = async () => {
    const rota = await app.request('GET', rotaPath, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { id: string }[] };
    return shifts.find(({ id }) => id === thursday.id);
  };
  const staffLinkShift = async () => {
    const page = await app.request('GET', `/api/staff-links/${token}`);
    const { shifts } = (await page.json()) as { shifts: { id: string }[] };
    return shifts.find(({ id }) => id === thursday.id);
  };
  const markSeen = () =>
    app.request('POST', `/api/staff-links/${token}/confirm-shifts`, {
      body: { shifts: [{ shiftId: thursday.id, shown: SHOWN }] },
    });
  const editThursday = (change: { staffMemberId?: string; startsAt?: string; notes?: string }) =>
    app.request('PATCH', `${rotaPath}/shifts/${thursday.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...SHOWN, ...change },
    });
  const sendUpdates = () => app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_NOON);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Kitchen',
      email: 'sam@example.com',
      phone: null,
    });
    jo = await createActiveStaffMember(app.db, venue.id, {
      name: 'Jo Bloggs',
      role: 'Kitchen',
      email: 'jo@example.com',
      phone: null,
    });
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
    published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    thursday = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when Sam asks for cover on a Seen Shift with a reason', () => {
    beforeEach(async () => {
      await markSeen();
      await ask({ asking: true, reason: '  Family wedding  ', shown: SHOWN });
    });

    describe.each([
      { scenario: 'the previous API version has sent the Shift again', respondedAt: null },
      { scenario: 'it has then been marked Seen on the previous API version', respondedAt: new Date(THURSDAY_10_AM) },
    ])('when $scenario, which leaves the request columns behind', ({ respondedAt }) => {
      beforeEach(async () => {
        await app.db.shift.update({
          where: { id: thursday.id },
          data: { response: respondedAt ? 'confirmed' : 'pending', declineReason: null, respondedAt },
        });
      });

      it('shows no request or reason on the Staff Link', async () => {
        expect(await staffLinkShift()).not.toHaveProperty('coverRequest');
      });

      it("shows no request or reason on the Owner's Rota", async () => {
        expect(await ownersShift()).not.toHaveProperty('coverRequest');
      });

      it('shows no request on the Published Rota', async () => {
        const view = await app.request('GET', rotaPath.replace('/rotas/', '/published-rotas/'), { as: OWNER });
        const { shifts } = (await view.json()) as { shifts: object[] };
        expect(shifts[0]).not.toHaveProperty('coverRequest');
      });
    });

    describe('when the Shift has started', () => {
      beforeEach(() => {
        app.setClock(THURSDAY_10_AM);
      });

      it('closes the request on the Staff Link, which shows Seen', async () => {
        const shift = await staffLinkShift();
        expect(shift).toMatchObject({ response: 'confirmed', declineReason: null, started: true });
        expect(shift).not.toHaveProperty('coverRequest');
      });

      it("closes the request on the Owner's Rota", async () => {
        expect(await ownersShift()).not.toHaveProperty('coverRequest');
      });

      it('refuses to take it back', async () => {
        const refused = await ask({ asking: false, shown: SHOWN });
        expect([refused.status, await refused.json()]).toEqual([409, { code: 'shift_started' }]);
      });
    });

    describe('when the Owner changes the start and has not sent updates', () => {
      beforeEach(async () => {
        await editThursday({ startsAt: THURSDAY_10_AM });
      });

      it('shows the Owner a Not seen Shift with no request', async () => {
        const shift = await ownersShift();
        expect(shift).toMatchObject({ response: 'pending', changed: true });
        expect(shift).not.toHaveProperty('coverRequest');
      });

      it('still shows Sam their request', async () => {
        expect(await staffLinkShift()).toMatchObject({ coverRequest: { reason: 'Family wedding' } });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(async () => {
          await sendUpdates();
        });

        it('ends the request', async () => {
          expect(await storedShift(app, thursday.id)).toMatchObject({
            response: 'pending',
            coverAskedAt: null,
            coverReason: null,
          });
        });
      });
    });

    describe('when the Owner gives the Shift to Jo and sends updates', () => {
      beforeEach(async () => {
        await editThursday({ staffMemberId: jo.id });
        await sendUpdates();
      });

      it('ends the request', async () => {
        expect(await storedShift(app, thursday.id)).toMatchObject({ staffMemberId: jo.id, coverAskedAt: null });
      });
    });

    describe('when the Owner changes only the notes and sends updates', () => {
      beforeEach(async () => {
        await editThursday({ notes: 'Deliveries' });
        await sendUpdates();
      });

      it('keeps the request', async () => {
        expect(await ownersShift()).toMatchObject({ coverRequest: { reason: 'Family wedding' } });
      });
    });
  });
});
