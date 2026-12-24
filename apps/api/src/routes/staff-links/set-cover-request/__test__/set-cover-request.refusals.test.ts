import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createRotaFor,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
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
    select: { staffMemberId: true, response: true, coverAskedAt: true, coverReason: true },
  });
}

describe('PUT /api/staff-links/:token/shifts/:shiftId/cover-request', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let jo: { id: string };
  let token: string;
  let published: { id: string; venueId: string };
  let thursday: { id: string };

  const ask = (body: object, shiftId = thursday.id) =>
    app.request('PUT', coverRequestPath({ token, shiftId }), { body });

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
    thursday = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Shift has started', () => {
    beforeEach(async () => {
      app.setClock(THURSDAY_10_AM);
      response = await ask({ asking: true, reason: 'Ill', shown: SHOWN });
    });

    it('responds with 409 and the shift_started code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_started' }]);
    });

    it('records no request', async () => {
      expect(await storedShift(app, thursday.id)).toMatchObject({ coverAskedAt: null, coverReason: null });
    });
  });

  describe("when Sam asks for cover on Jo's Shift", () => {
    let josShift: { id: string };

    beforeEach(async () => {
      josShift = await createShift(app.db, { rota: published, staffMemberId: jo.id, ...THURSDAY_9_TO_5 });
      response = await ask({ asking: true, shown: SHOWN }, josShift.id);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("records no request on Jo's Shift", async () => {
      expect(await storedShift(app, josShift.id)).toMatchObject({ coverAskedAt: null });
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
      const theirRota = await createPublishedRotaFor(app.db, { venueId: otherVenue.id, weekStart: WEEK_START });
      theirShift = await createShift(app.db, { rota: theirRota, staffMemberId: pat.id, ...THURSDAY_9_TO_5 });
      response = await ask({ asking: true, shown: SHOWN }, theirShift.id);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("records no request on the other venue's Shift", async () => {
      expect(await storedShift(app, theirShift.id)).toMatchObject({ coverAskedAt: null });
    });
  });

  describe.each([
    { scenario: 'the reason is over 200 characters', body: { asking: true, reason: 'x'.repeat(201), shown: SHOWN } },
    { scenario: "the body doesn't say whether cover is asked for", body: { shown: SHOWN } },
    { scenario: "the body doesn't say what the page showed", body: { asking: true } },
  ])('when $scenario', ({ body }) => {
    beforeEach(async () => {
      response = await ask(body);
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('leaves the Shift as it was', async () => {
      expect(await storedShift(app, thursday.id)).toMatchObject({ response: 'pending', coverAskedAt: null });
    });
  });

  describe('when Sam asks for cover on a Shift that Send Updates has removed', () => {
    let deleted: { id: string };

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
      deleted = await createShift(app.db, {
        rota: draft,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      const nextWeek = `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-23`;
      await app.request('POST', `${nextWeek}/publish`, { as: OWNER });
      await app.request('DELETE', `${nextWeek}/shifts/${deleted.id}`, { as: OWNER });
      await app.request('POST', `${nextWeek}/send-updates`, { as: OWNER });
      response = await ask({ asking: true, shown: SHOWN }, deleted.id);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when Sam asks for cover on a Shift in next Week's Draft Rota", () => {
    let draftShift: { id: string };

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-23' });
      draftShift = await createShift(app.db, {
        rota: draft,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      response = await ask({ asking: true, shown: SHOWN }, draftShift.id);
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('records no request on the Draft Shift', async () => {
      expect(await storedShift(app, draftShift.id)).toMatchObject({ coverAskedAt: null });
    });
  });

  describe.each([
    {
      scenario: 'the token is unknown',
      unknownToken: true,
      shiftId: () => thursday.id,
      body: { asking: false, shown: SHOWN },
    },
    {
      scenario: 'the token is unknown and the body is not valid',
      unknownToken: true,
      shiftId: () => thursday.id,
      body: {},
    },
    {
      scenario: 'the Shift ID is not a UUID',
      unknownToken: false,
      shiftId: () => 'abc',
      body: { asking: false, shown: SHOWN },
    },
  ])('when $scenario', ({ unknownToken, shiftId, body }) => {
    beforeEach(async () => {
      const path = coverRequestPath({ token: unknownToken ? 'not-a-real-token' : token, shiftId: shiftId() });
      response = await app.request('PUT', path, { body });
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
      response = await ask({ asking: true, shown: SHOWN });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
