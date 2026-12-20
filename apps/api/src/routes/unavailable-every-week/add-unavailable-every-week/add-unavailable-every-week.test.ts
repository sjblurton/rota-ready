import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createArchivedStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SUSAN = { name: 'Susan Clarke', role: 'Bar', email: 'susan@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const NOW = '2026-03-02T12:00:00.000Z';
const SCHOOL_RUN = { days: 'monday_to_friday', time: 'before', endsAt: '12:00' };

type Venue = { id: string };
type StaffMember = { id: string };

describe('POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-every-week', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let susan: StaffMember;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    susan = await createActiveStaffMember(app.db, ownVenue.id, SUSAN);
  });

  afterEach(() => app.close());

  type EveryWeekPathArguments = { venueId: string; staffMemberId: string };

  function everyWeekPath({ venueId, staffMemberId }: EveryWeekPathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-every-week`;
  }

  type AddEveryWeekArguments = { venueId: string; staffMemberId: string; body: object; as?: typeof OWNER };

  function addEveryWeek({ venueId, staffMemberId, body, as = OWNER }: AddEveryWeekArguments) {
    return app.request('POST', everyWeekPath({ venueId, staffMemberId }), { as, body });
  }

  async function everyWeekOf(venueId: string, as = OWNER) {
    return (await app.request('GET', `/api/venues/${venueId}/unavailable-every-week`, { as })).json();
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', everyWeekPath({ venueId: ownVenue.id, staffMemberId: susan.id }), {
        body: SCHOOL_RUN,
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addEveryWeek({
        venueId: ownVenue.id,
        staffMemberId: susan.id,
        body: SCHOOL_RUN,
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await everyWeekOf(ownVenue.id)).toEqual([]);
    });
  });

  describe("when the Owner adds to another venue's Staff Member through their own venue", () => {
    let anchorJo: StaffMember;

    beforeEach(async () => {
      anchorJo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: anchorJo.id, body: SCHOOL_RUN });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("stores nothing for the other venue's Staff Member", async () => {
      expect(await everyWeekOf(otherVenue.id, OTHER_OWNER)).toEqual([]);
    });
  });

  describe('when the Staff Member id is not a uuid', () => {
    beforeEach(async () => {
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: 'susan', body: SCHOOL_RUN });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Staff Member is archived', () => {
    beforeEach(async () => {
      const archived = await createArchivedStaffMember(app.db, ownVenue.id, {
        name: 'Jo Bloggs',
        role: 'Kitchen',
        phone: null,
      });
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: archived.id, body: SCHOOL_RUN });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner adds Monday to Friday before 12:00', () => {
    beforeEach(async () => {
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body: SCHOOL_RUN });
    });

    it('responds with 201 and the entry', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          staffMemberId: susan.id,
          days: 'monday_to_friday',
          startsAt: null,
          endsAt: '12:00',
          clashingShifts: [],
        },
      ]);
    });

    it('lists it for the Venue', async () => {
      const { id } = (await response.json()) as { id: string };
      expect(await everyWeekOf(ownVenue.id)).toEqual([
        { id, staffMemberId: susan.id, days: 'monday_to_friday', startsAt: null, endsAt: '12:00' },
      ]);
    });
  });

  describe.each([
    {
      case: 'every Tuesday, all day',
      body: { days: 'tuesday', time: 'all_day' },
      stored: { days: 'tuesday', startsAt: null, endsAt: null },
    },
    {
      case: 'every Sunday, all day, with stray times',
      body: { days: 'sunday', time: 'all_day', startsAt: '09:00', endsAt: '17:00' },
      stored: { days: 'sunday', startsAt: null, endsAt: null },
    },
    {
      case: 'every day after 18:00',
      body: { days: 'every_day', time: 'after', startsAt: '18:00', endsAt: '23:00' },
      stored: { days: 'every_day', startsAt: '18:00', endsAt: null },
    },
    {
      case: 'every Saturday between 09:00 and 13:30',
      body: { days: 'saturday', time: 'between', startsAt: '09:00', endsAt: '13:30' },
      stored: { days: 'saturday', startsAt: '09:00', endsAt: '13:30' },
    },
  ])('when the Owner adds $case', ({ body, stored }) => {
    beforeEach(async () => {
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body });
    });

    it('responds with 201 and keeps only the times that option uses', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: expect.any(String), staffMemberId: susan.id, ...stored, clashingShifts: [] },
      ]);
    });
  });

  describe.each([
    { case: 'the days are missing', body: { time: 'all_day' } },
    { case: 'the days are empty', body: { days: '', time: 'all_day' } },
    { case: 'the days are unknown', body: { days: 'weekends', time: 'all_day' } },
    { case: 'the time option is unknown', body: { days: 'monday', time: 'evenings' } },
    { case: 'before has no end time', body: { days: 'monday', time: 'before' } },
    { case: 'after has no start time', body: { days: 'monday', time: 'after', endsAt: '12:00' } },
    { case: 'a time is not a time', body: { days: 'monday', time: 'before', endsAt: '25:00' } },
    { case: 'a time is not on a quarter hour', body: { days: 'monday', time: 'after', startsAt: '18:10' } },
    { case: 'before is midnight, which is never', body: { days: 'monday', time: 'before', endsAt: '00:00' } },
    { case: 'after is midnight, which is all day', body: { days: 'monday', time: 'after', startsAt: '00:00' } },
    {
      case: 'between ends before it starts',
      body: { days: 'monday', time: 'between', startsAt: '14:00', endsAt: '09:00' },
    },
    {
      case: 'between starts and ends together',
      body: { days: 'monday', time: 'between', startsAt: '14:00', endsAt: '14:00' },
    },
  ])('when $case', ({ body }) => {
    beforeEach(async () => {
      response = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when Susan is archived while the request waits on her row lock', () => {
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdStaffMemberLock(susan.id);
      pending = addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body: SCHOOL_RUN });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.staffMember.update({ where: { id: susan.id }, data: { archivedAt: new Date(NOW), email: null } }),
      );
      response = await pending;
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await app.db.unavailableEveryWeek.count()).toBe(0);
    });
  });
});
