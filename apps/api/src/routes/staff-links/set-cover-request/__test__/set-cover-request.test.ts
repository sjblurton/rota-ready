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
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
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
      response = await ask({ asking: true, reason: '  Family wedding  ', shown: SHOWN });
    });

    it('responds with 200 and the Cover Request with the trimmed reason', async () => {
      expect([response.status, await response.json()]).toMatchObject([
        200,
        { id: thursday.id, coverRequest: { reason: 'Family wedding' } },
      ]);
    });

    it('leaves the Shift with Sam, Seen underneath', async () => {
      expect(await storedShift(app, thursday.id)).toEqual({
        staffMemberId: sam.id,
        response: 'confirmed',
        declineReason: null,
        coverAskedAt: new Date(WEDNESDAY_NOON),
        coverReason: 'Family wedding',
      });
    });

    it("shows the Cover Request on the Owner's Rota", async () => {
      expect(await ownersShift()).toMatchObject({
        staffMemberId: sam.id,
        coverRequest: { reason: 'Family wedding' },
      });
    });

    it('shows the Cover Request on the Rota a Manager with Can view reads', async () => {
      const view = await app.request('GET', rotaPath.replace('/rotas/', '/published-rotas/'), { as: OWNER });
      expect(await view.json()).toMatchObject({ shifts: [{ id: thursday.id, coverRequest: {} }] });
    });

    describe('when Sam takes it back', () => {
      beforeEach(async () => {
        response = await ask({ asking: false, shown: SHOWN });
      });

      it('puts Seen back', async () => {
        const shift = (await response.json()) as Record<string, unknown>;
        expect([shift.response, shift.coverRequest]).toEqual(['confirmed', undefined]);
      });

      it('clears the reason', async () => {
        expect(await storedShift(app, thursday.id)).toMatchObject({ coverAskedAt: null, coverReason: null });
      });
    });
  });

  describe('when Sam asks for cover on a Not seen Shift', () => {
    beforeEach(async () => {
      await ask({ asking: true, shown: SHOWN });
    });

    it('marks it Seen underneath', async () => {
      expect(await storedShift(app, thursday.id)).toMatchObject({
        response: 'confirmed',
        coverAskedAt: new Date(WEDNESDAY_NOON),
      });
    });

    it('shows Seen when Sam takes it back', async () => {
      response = await ask({ asking: false, shown: SHOWN });
      expect(await response.json()).toMatchObject({ response: 'confirmed' });
    });
  });

  describe.each([
    {
      scenario: 'Sam asks for cover',
      answer: async (shown: object) => {
        await ask({ asking: true, shown });
      },
    },
    {
      scenario: 'a Staff Link page opened before Ask for cover declines it',
      answer: async (shown: object) => {
        await app.request('PUT', `/api/staff-links/${token}/shifts/${thursday.id}/response`, {
          body: { response: 'declined', shown },
        });
      },
    },
  ])('when the Shift changed, is Not seen, and $scenario', ({ answer }) => {
    beforeEach(async () => {
      await editThursday({ startsAt: THURSDAY_10_AM });
      await sendUpdates();
      await answer({ ...SHOWN, startsAt: THURSDAY_10_AM });
    });

    it('stops telling Sam what the times were', async () => {
      expect(await staffLinkShift()).toMatchObject({ previous: null });
    });
  });

  describe('when the Shift was Declined before Cover Requests', () => {
    beforeEach(async () => {
      await app.db.shift.update({
        where: { id: thursday.id },
        data: { response: 'declined', declineReason: 'Holiday' },
      });
    });

    it('shows the Owner a Cover Request with the Decline Reason', async () => {
      expect(await ownersShift()).toMatchObject({ coverRequest: { reason: 'Holiday' } });
    });

    describe('when Sam takes it back', () => {
      beforeEach(async () => {
        response = await ask({ asking: false, shown: SHOWN });
      });

      it('leaves the Shift Seen with no reason', async () => {
        expect(await storedShift(app, thursday.id)).toMatchObject({
          response: 'confirmed',
          declineReason: null,
          coverAskedAt: null,
        });
      });
    });
  });
});
