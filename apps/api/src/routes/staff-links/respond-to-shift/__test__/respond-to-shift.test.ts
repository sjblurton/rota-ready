import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  roleFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const THURSDAY_9_TO_5 = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
};
const SHOWN = { ...THURSDAY_9_TO_5, untilClose: false };

type ResponsePathArguments = { token: string; shiftId: string };

function responsePath({ token, shiftId }: ResponsePathArguments) {
  return `/api/staff-links/${token}/shifts/${shiftId}/response`;
}

function storedResponse(app: TestApp, shiftId: string) {
  return app.db.shift.findUnique({
    where: { id: shiftId },
    select: { response: true, declineReason: true, respondedAt: true, coverAskedAt: true, coverReason: true },
  });
}

describe('PUT /api/staff-links/:token/shifts/:shiftId/response', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let token: string;
  let published: { id: string; venueId: string };
  let thursday: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_NOON);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const added = await app.request('POST', `/api/venues/${venue.id}/staff-members`, {
      as: OWNER,
      body: {
        name: SAM.name,
        email: SAM.email,
        phone: SAM.phone,
        roleId: (await roleFor(app.db, { venueId: venue.id, name: SAM.role })).id,
      },
    });
    sam = (await added.json()) as { id: string };
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
    published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
    thursday = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when Sam Confirms their Thursday Shift', () => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 200 and the Confirmed Shift', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          id: thursday.id,
          ...THURSDAY_9_TO_5,
          untilClose: false,
          roleId: expect.any(String),
          role: 'Kitchen',
          departmentId: expect.any(String),
          department: 'Main',
          notes: null,
          response: 'confirmed',
          declineReason: null,
          started: false,
          changed: false,
          previous: null,
        },
      ]);
    });

    it('stores the Shift Response with the time Sam answered', async () => {
      expect(await storedResponse(app, thursday.id)).toEqual({
        response: 'confirmed',
        declineReason: null,
        respondedAt: new Date(WEDNESDAY_NOON),
        coverAskedAt: null,
        coverReason: null,
      });
    });

    it('never writes the token to the logs', () => {
      expect(app.logs()).not.toContain(token);
    });

    describe('when Sam changes their mind and Declines it with a reason', () => {
      beforeEach(async () => {
        response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
          body: { response: 'declined', declineReason: 'Dentist', shown: SHOWN },
        });
      });

      it('stores a Cover Request and keeps it Seen underneath', async () => {
        expect(await storedResponse(app, thursday.id)).toMatchObject({
          response: 'confirmed',
          coverAskedAt: new Date(WEDNESDAY_NOON),
          coverReason: 'Dentist',
        });
      });
    });
  });

  describe('when Sam Declines their Thursday Shift with a reason', () => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
        body: { response: 'declined', declineReason: '  Dentist appointment  ', shown: SHOWN },
      });
    });

    it('responds with 200 and the Declined Shift with the trimmed Decline Reason', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          id: thursday.id,
          ...THURSDAY_9_TO_5,
          untilClose: false,
          roleId: expect.any(String),
          role: 'Kitchen',
          departmentId: expect.any(String),
          department: 'Main',
          notes: null,
          response: 'declined',
          declineReason: 'Dentist appointment',
          coverRequest: { reason: 'Dentist appointment' },
          started: false,
          changed: false,
          previous: null,
        },
      ]);
    });

    describe('when the Owner opens that Week', () => {
      beforeEach(async () => {
        response = await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16`, {
          as: OWNER,
        });
      });

      it('shows the Shift as Declined with the Decline Reason', async () => {
        expect(await response.json()).toMatchObject({
          shifts: [{ id: thursday.id, response: 'declined', declineReason: 'Dentist appointment' }],
        });
      });
    });

    describe('when Sam changes their mind and Confirms it', () => {
      beforeEach(async () => {
        response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
          body: { response: 'confirmed', shown: SHOWN },
        });
      });

      it('stores the Confirm and ends the Cover Request', async () => {
        expect(await storedResponse(app, thursday.id)).toMatchObject({
          response: 'confirmed',
          coverAskedAt: null,
          coverReason: null,
        });
      });
    });
  });

  describe('when Sam Declines their Thursday Shift without a reason', () => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
        body: { response: 'declined', shown: SHOWN },
      });
    });

    it('stores a Cover Request with no reason, Seen underneath', async () => {
      expect(await storedResponse(app, thursday.id)).toMatchObject({
        response: 'confirmed',
        coverAskedAt: new Date(WEDNESDAY_NOON),
        coverReason: null,
      });
    });
  });
});
