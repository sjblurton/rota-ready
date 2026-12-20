import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createArchivedStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const NOW = '2026-03-02T12:00:00.000Z';
const LAST_MONTH_START = '2026-02-09';
const LAST_MONTH_END = '2026-02-13';
const HOLIDAY_START = '2026-08-04';
const HOLIDAY_END = '2026-08-10';
const NOTE_MAX_LENGTH = 100;

type Venue = { id: string };
type StaffMember = { id: string };

describe('POST /api/venues/:venueId/staff-members/:staffMemberId/unavailable-dates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let sam: StaffMember;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  type UnavailableDatesPathArguments = { venueId: string; staffMemberId: string };

  function unavailableDatesPath({ venueId, staffMemberId }: UnavailableDatesPathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates`;
  }

  type AddUnavailableDateArguments = { venueId: string; staffMemberId: string; body: object; as?: typeof OWNER };

  function addUnavailableDate({ venueId, staffMemberId, body, as = OWNER }: AddUnavailableDateArguments) {
    return app.request('POST', unavailableDatesPath({ venueId, staffMemberId }), {
      as,
      body,
    });
  }

  async function unavailableDatesOf(venueId: string, as = OWNER) {
    return (await app.request('GET', `/api/venues/${venueId}/unavailable-dates`, { as })).json();
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', unavailableDatesPath({ venueId: ownVenue.id, staffMemberId: sam.id }), {
        body: { firstDate: HOLIDAY_START },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: HOLIDAY_START },
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await unavailableDatesOf(ownVenue.id)).toEqual([]);
    });
  });

  describe("when the Owner adds to another venue's Staff Member through their own venue", () => {
    let anchorJo: StaffMember;

    beforeEach(async () => {
      anchorJo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: anchorJo.id,
        body: { firstDate: HOLIDAY_START },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("stores nothing for the other venue's Staff Member", async () => {
      expect(await unavailableDatesOf(otherVenue.id, OTHER_OWNER)).toEqual([]);
    });
  });

  describe('when the Staff Member id is not a uuid', () => {
    beforeEach(async () => {
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: 'sam',
        body: { firstDate: HOLIDAY_START },
      });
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
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: archived.id,
        body: { firstDate: HOLIDAY_START },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner adds one date with a note', () => {
    beforeEach(async () => {
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: HOLIDAY_START, note: '  Dentist  ' },
      });
    });

    it('responds with 201 and the entry, ending on the same date, with the note trimmed', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          staffMemberId: sam.id,
          firstDate: HOLIDAY_START,
          lastDate: HOLIDAY_START,
          note: 'Dentist',
          clashingShifts: [],
        },
      ]);
    });

    it('lists it for the Venue', async () => {
      const { id } = (await response.json()) as { id: string };
      expect(await unavailableDatesOf(ownVenue.id)).toEqual([
        { id, staffMemberId: sam.id, firstDate: HOLIDAY_START, lastDate: HOLIDAY_START, note: 'Dentist' },
      ]);
    });
  });

  describe('when the Owner adds a range without a note', () => {
    beforeEach(async () => {
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: HOLIDAY_START, lastDate: HOLIDAY_END, note: '' },
      });
    });

    it('responds with 201 and the range, with no note', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          staffMemberId: sam.id,
          firstDate: HOLIDAY_START,
          lastDate: HOLIDAY_END,
          note: null,
          clashingShifts: [],
        },
      ]);
    });
  });

  describe('when the Owner adds a range that ended last month', () => {
    beforeEach(async () => {
      response = await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: LAST_MONTH_START, lastDate: LAST_MONTH_END },
      });
    });

    it('responds with 201 and the range', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          staffMemberId: sam.id,
          firstDate: LAST_MONTH_START,
          lastDate: LAST_MONTH_END,
          note: null,
          clashingShifts: [],
        },
      ]);
    });
  });

  describe.each([
    { case: 'the first date is missing', body: { lastDate: HOLIDAY_END } },
    { case: 'the first date is not a date', body: { firstDate: '2026-02-30' } },
    { case: 'the last date is before the first', body: { firstDate: HOLIDAY_END, lastDate: HOLIDAY_START } },
    { case: 'the note is too long', body: { firstDate: HOLIDAY_START, note: 'x'.repeat(NOTE_MAX_LENGTH + 1) } },
  ])('when $case', ({ body }) => {
    beforeEach(async () => {
      response = await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: sam.id, body });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe('when Sam is archived while the request waits on his row lock', () => {
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      lock = await app.holdStaffMemberLock(sam.id);
      pending = addUnavailableDate({ venueId: ownVenue.id, staffMemberId: sam.id, body: { firstDate: HOLIDAY_START } });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.staffMember.update({ where: { id: sam.id }, data: { archivedAt: new Date(NOW), email: null } }),
      );
      response = await pending;
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('stores nothing', async () => {
      expect(await app.db.unavailableDate.count()).toBe(0);
    });
  });

  describe('when Sam opens his Staff Link after the Owner adds a date with a note', () => {
    beforeEach(async () => {
      await addUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        body: { firstDate: HOLIDAY_START, note: 'Hospital appointment' },
      });
      const link = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members/${sam.id}/staff-link`, {
        as: OWNER,
      });
      const { token } = (await link.json()) as { token: string };
      response = await app.request('GET', `/api/staff-links/${token}`);
    });

    it('never shows him the note', async () => {
      expect([response.status, (await response.text()).includes('Hospital appointment')]).toEqual([200, false]);
    });
  });
});
