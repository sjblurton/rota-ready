import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SUSAN = { name: 'Susan Clarke', role: 'Bar', email: 'susan@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };

type Venue = { id: string };
type StaffMember = { id: string };

describe('GET /api/venues/:venueId/unavailable-every-week', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let susan: StaffMember;
  let jo: StaffMember;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    susan = await createActiveStaffMember(app.db, ownVenue, SUSAN);
    jo = await createActiveStaffMember(app.db, ownVenue, JO);
  });

  afterEach(() => app.close());

  function everyWeekPath(venue: Venue) {
    return `/api/venues/${venue.id}/unavailable-every-week`;
  }

  function addEveryWeek({
    venue,
    staffMember,
    body,
    as = OWNER,
  }: {
    venue: Venue;
    staffMember: StaffMember;
    body: object;
    as?: typeof OWNER;
  }) {
    return app.request('POST', `/api/venues/${venue.id}/staff-members/${staffMember.id}/unavailable-every-week`, {
      as,
      body,
    });
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('GET', everyWeekPath(ownVenue));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      await addEveryWeek({ venue: ownVenue, staffMember: susan, body: { days: 'monday', time: 'all_day' } });
      response = await app.request('GET', everyWeekPath(ownVenue), { as: OTHER_OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner has added entries for Susan and Jo', () => {
    beforeEach(async () => {
      await addEveryWeek({
        venue: ownVenue,
        staffMember: susan,
        body: { days: 'saturday', time: 'between', startsAt: '09:00', endsAt: '13:00' },
      });
      await addEveryWeek({ venue: ownVenue, staffMember: jo, body: { days: 'tuesday', time: 'all_day' } });
      await addEveryWeek({
        venue: ownVenue,
        staffMember: susan,
        body: { days: 'monday_to_friday', time: 'before', endsAt: '12:00' },
      });
      await addEveryWeek({
        venue: ownVenue,
        staffMember: jo,
        body: { days: 'every_day', time: 'after', startsAt: '22:00' },
      });
      await addEveryWeek({
        venue: ownVenue,
        staffMember: susan,
        body: { days: 'saturday', time: 'after', startsAt: '20:00' },
      });
      response = await app.request('GET', everyWeekPath(ownVenue), { as: OWNER });
    });

    it('lists them every day first, then Monday to Friday, then each day in order, earliest times first', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        [
          { id: expect.any(String), staffMemberId: jo.id, days: 'every_day', startsAt: '22:00', endsAt: null },
          {
            id: expect.any(String),
            staffMemberId: susan.id,
            days: 'monday_to_friday',
            startsAt: null,
            endsAt: '12:00',
          },
          { id: expect.any(String), staffMemberId: jo.id, days: 'tuesday', startsAt: null, endsAt: null },
          { id: expect.any(String), staffMemberId: susan.id, days: 'saturday', startsAt: '09:00', endsAt: '13:00' },
          { id: expect.any(String), staffMemberId: susan.id, days: 'saturday', startsAt: '20:00', endsAt: null },
        ],
      ]);
    });
  });

  describe("when another venue has entries and one of the Owner's Staff Members is archived", () => {
    beforeEach(async () => {
      const anchorSusan = await createActiveStaffMember(app.db, otherVenue, SUSAN);
      await addEveryWeek({
        venue: otherVenue,
        staffMember: anchorSusan,
        body: { days: 'monday', time: 'all_day' },
        as: OTHER_OWNER,
      });
      await addEveryWeek({ venue: ownVenue, staffMember: jo, body: { days: 'monday', time: 'all_day' } });
      await addEveryWeek({ venue: ownVenue, staffMember: susan, body: { days: 'friday', time: 'all_day' } });
      await app.request('POST', `/api/venues/${ownVenue.id}/staff-members/${jo.id}/archive`, { as: OWNER });
      response = await app.request('GET', everyWeekPath(ownVenue), { as: OWNER });
    });

    it("lists only the Owner's active Staff Members' entries", async () => {
      expect(await response.json()).toEqual([
        { id: expect.any(String), staffMemberId: susan.id, days: 'friday', startsAt: null, endsAt: null },
      ]);
    });
  });
});
