import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  roleFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const THURSDAY_9_TO_5 = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
};
const SHOWN = { ...THURSDAY_9_TO_5, untilClose: false };
const STARTED_SHOWN = { startsAt: WEDNESDAY_NOON, endsAt: '2026-11-18T18:00:00.000Z', untilClose: false };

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

  describe('when Sam answers a Shift that was published, deleted and then removed by Send Updates', () => {
    let deleted: { id: string };

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
      deleted = await createShift(app.db, {
        rota: draft,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-23/publish`, {
        as: OWNER,
      });
      await app.request(
        'DELETE',
        `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-23/shifts/${deleted.id}`,
        {
          as: OWNER,
        },
      );
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-23/send-updates`, {
        as: OWNER,
      });
      response = await app.request('PUT', responsePath({ token, shiftId: deleted.id }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Shift Pending', async () => {
      expect(await storedResponse(app, deleted.id)).toMatchObject({ response: 'pending' });
    });
  });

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

  describe.each([
    {
      scenario: 'the Decline Reason is over 200 characters',
      body: { response: 'declined', declineReason: 'x'.repeat(201), shown: SHOWN },
    },
    { scenario: 'the Shift Response is not Confirmed or Declined', body: { response: 'pending' } },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), { body });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('leaves the Shift Pending', async () => {
      expect(await storedResponse(app, thursday.id)).toEqual({
        response: 'pending',
        declineReason: null,
        respondedAt: null,
        coverAskedAt: null,
        coverReason: null,
      });
    });
  });

  describe('when the Shift started at noon', () => {
    let started: { id: string };

    beforeEach(async () => {
      started = await createShift(app.db, {
        rota: published,
        staffMemberId: sam.id,
        startsAt: WEDNESDAY_NOON,
        endsAt: '2026-11-18T18:00:00.000Z',
      });
      response = await app.request('PUT', responsePath({ token, shiftId: started.id }), {
        body: { response: 'declined', declineReason: 'Ill', shown: STARTED_SHOWN },
      });
    });

    it('responds with 409 and the shift_started code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_started' }]);
    });

    it('leaves the Shift Pending', async () => {
      expect(await storedResponse(app, started.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when Sam answers Jo's Shift", () => {
    let josShift: { id: string };

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, JO);
      josShift = await createShift(app.db, { rota: published, staffMemberId: jo.id, ...THURSDAY_9_TO_5 });
      response = await app.request('PUT', responsePath({ token, shiftId: josShift.id }), {
        body: { response: 'declined', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves Jo's Shift Pending", async () => {
      expect(await storedResponse(app, josShift.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when Sam answers a Shift in next Week's Draft Rota", () => {
    let draftShift: { id: string };

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
      draftShift = await createShift(app.db, {
        rota: draft,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      response = await app.request('PUT', responsePath({ token, shiftId: draftShift.id }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves the Draft Shift Pending', async () => {
      expect(await storedResponse(app, draftShift.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe("when another venue's Shift is sent through Sam's Staff Link", () => {
    let theirShift: { id: string };

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      const pat = await createActiveStaffMember(app.db, otherVenue.id, {
        name: 'Pat Other',
        role: 'Bar',
        email: 'pat@example.com',
        phone: null,
      });
      const theirRota = await createPublishedRotaFor(app.db, { venueId: otherVenue.id, weekStart: '2026-11-16' });
      theirShift = await createShift(app.db, { rota: theirRota, staffMemberId: pat.id, ...THURSDAY_9_TO_5 });
      response = await app.request('PUT', responsePath({ token, shiftId: theirShift.id }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Shift Pending", async () => {
      expect(await storedResponse(app, theirShift.id)).toMatchObject({ response: 'pending' });
    });
  });

  describe.each([
    { scenario: 'the token is unknown', body: { response: 'confirmed' } },
    { scenario: 'the token is unknown and the body is not valid', body: { response: 'maybe' } },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token: 'not-a-real-token', shiftId: thursday.id }), { body });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when Sam has been archived', () => {
    beforeEach(async () => {
      await app.db.staffMember.update({
        where: { id: sam.id },
        data: { archivedAt: new Date(WEDNESDAY_NOON), email: null },
      });
      response = await app.request('PUT', responsePath({ token, shiftId: thursday.id }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Shift ID is not a UUID', () => {
    beforeEach(async () => {
      response = await app.request('PUT', responsePath({ token, shiftId: 'abc' }), {
        body: { response: 'confirmed', shown: SHOWN },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
