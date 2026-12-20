import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Bar', email: 'jo@example.com', phone: null };

type Venue = { id: string };
type StaffMember = { id: string };

describe('GET /api/venues/:venueId/unavailable-dates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let sam: StaffMember;
  let jo: StaffMember;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
  });

  afterEach(() => app.close());

  function unavailableDatesPath(venueId: string) {
    return `/api/venues/${venueId}/unavailable-dates`;
  }

  type AddUnavailableDateArguments = { venueId: string; staffMemberId: string; body: object; as?: typeof OWNER };

  function addUnavailableDate({ venueId, staffMemberId, body, as = OWNER }: AddUnavailableDateArguments) {
    return app.request('POST', `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates`, {
      as,
      body,
    });
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', unavailableDatesPath(ownVenue.id));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: sam.id, body: { firstDate: '2026-08-04' } });
      response = await app.request('GET', unavailableDatesPath(ownVenue.id), { as: OTHER_OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner has added dates for Sam and Jo, including one that has ended', () => {
    beforeEach(async () => {
      await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: '2026-08-04', lastDate: '2026-08-10', note: 'Spain' },
      });
      await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: jo.id,
        body: { firstDate: '2026-02-27', lastDate: '2026-03-03' },
      });
      await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: '2026-02-25', lastDate: '2026-03-01' },
      });
      await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: jo.id, body: { firstDate: '2026-04-01' } });
      response = await app.request('GET', unavailableDatesPath(ownVenue.id), { as: OWNER });
    });

    it('lists them all, earliest first, including the one that ended yesterday', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [
          {
            id: expect.any(String),
            staffMemberId: sam.id,
            firstDate: '2026-02-25',
            lastDate: '2026-03-01',
            note: null,
          },
          { id: expect.any(String), staffMemberId: jo.id, firstDate: '2026-02-27', lastDate: '2026-03-03', note: null },
          { id: expect.any(String), staffMemberId: jo.id, firstDate: '2026-04-01', lastDate: '2026-04-01', note: null },
          {
            id: expect.any(String),
            staffMemberId: sam.id,
            firstDate: '2026-08-04',
            lastDate: '2026-08-10',
            note: 'Spain',
          },
        ],
      ]);
    });
  });

  describe("when another venue has dates and one of the Owner's Staff Members is archived", () => {
    beforeEach(async () => {
      const anchorSam = await createActiveStaffMember(app.db, otherVenue.id, SAM);
      await addUnavailableDate({
        venueId: otherVenue.id,
        staffMemberId: anchorSam.id,
        body: { firstDate: '2026-08-04' },
        as: OTHER_OWNER,
      });
      await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: jo.id, body: { firstDate: '2026-08-04' } });
      await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: sam.id, body: { firstDate: '2026-09-01' } });
      await app.request('POST', `/api/venues/${ownVenue.id}/staff-members/${jo.id}/archive`, { as: OWNER });
      response = await app.request('GET', unavailableDatesPath(ownVenue.id), { as: OWNER });
    });

    it("lists only the Owner's active Staff Members' dates", async () => {
      expect(await response.json()).toEqual([
        { id: expect.any(String), staffMemberId: sam.id, firstDate: '2026-09-01', lastDate: '2026-09-01', note: null },
      ]);
    });
  });
});
