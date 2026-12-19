import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const NOW = '2026-03-02T12:00:00.000Z';
const HOLIDAY_START = '2026-08-04';
const DENTIST = '2026-09-01';

type Venue = { id: string };
type StaffMember = { id: string };
type UnavailableDate = { id: string; firstDate: string };

describe('DELETE /api/venues/:venueId/staff-members/:staffMemberId/unavailable-dates/:unavailableDateId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let sam: StaffMember;
  let holiday: UnavailableDate;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue, SAM);
    holiday = await addUnavailableDate({ venue: ownVenue, staffMember: sam, body: { firstDate: HOLIDAY_START } });
  });

  afterEach(() => app.close());

  function unavailableDatePath(venue: Venue, staffMember: StaffMember, unavailableDate: { id: string }) {
    return `/api/venues/${venue.id}/staff-members/${staffMember.id}/unavailable-dates/${unavailableDate.id}`;
  }

  async function addUnavailableDate({
    venue,
    staffMember,
    body,
    as = OWNER,
  }: {
    venue: Venue;
    staffMember: StaffMember;
    body: object;
    as?: typeof OWNER;
  }): Promise<UnavailableDate> {
    const added = await app.request(
      'POST',
      `/api/venues/${venue.id}/staff-members/${staffMember.id}/unavailable-dates`,
      {
        as,
        body,
      },
    );
    return added.json() as Promise<UnavailableDate>;
  }

  function removeUnavailableDate({
    venue,
    staffMember,
    unavailableDate,
    as = OWNER,
  }: {
    venue: Venue;
    staffMember: StaffMember;
    unavailableDate: { id: string };
    as?: typeof OWNER;
  }) {
    return app.request('DELETE', unavailableDatePath(venue, staffMember, unavailableDate), { as });
  }

  async function firstDatesOf(venue: Venue, as = OWNER) {
    const list = (await (
      await app.request('GET', `/api/venues/${venue.id}/unavailable-dates`, { as })
    ).json()) as UnavailableDate[];
    return list.map(({ firstDate }) => firstDate);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('DELETE', unavailableDatePath(ownVenue, sam, holiday));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await removeUnavailableDate({
        venue: ownVenue,
        staffMember: sam,
        unavailableDate: holiday,
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the date', async () => {
      expect(await firstDatesOf(ownVenue)).toEqual([HOLIDAY_START]);
    });
  });

  describe("when the Owner removes another venue's date through their own venue", () => {
    let anchorJo: StaffMember;
    let anchorHoliday: UnavailableDate;

    beforeEach(async () => {
      anchorJo = await createActiveStaffMember(app.db, otherVenue, JO);
      anchorHoliday = await addUnavailableDate({
        venue: otherVenue,
        staffMember: anchorJo,
        body: { firstDate: HOLIDAY_START },
        as: OTHER_OWNER,
      });
      response = await removeUnavailableDate({
        venue: ownVenue,
        staffMember: anchorJo,
        unavailableDate: anchorHoliday,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("keeps the other venue's date", async () => {
      expect(await firstDatesOf(otherVenue, OTHER_OWNER)).toEqual([HOLIDAY_START]);
    });
  });

  describe("when the Owner removes Sam's date through another of their Staff Members", () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, ownVenue, JO);
      response = await removeUnavailableDate({ venue: ownVenue, staffMember: jo, unavailableDate: holiday });
    });

    it('responds with 404 and keeps the date', async () => {
      expect([response.status, await firstDatesOf(ownVenue)]).toEqual([404, [HOLIDAY_START]]);
    });
  });

  describe.each([
    { case: 'the Staff Member id', path: () => unavailableDatePath(ownVenue, { id: 'sam' }, holiday) },
    { case: 'the date id', path: () => unavailableDatePath(ownVenue, sam, { id: 'holiday' }) },
  ])('when $case is not a uuid', ({ path }) => {
    beforeEach(async () => {
      response = await app.request('DELETE', path(), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner removes the holiday and keeps another date', () => {
    beforeEach(async () => {
      await addUnavailableDate({ venue: ownVenue, staffMember: sam, body: { firstDate: DENTIST } });
      response = await removeUnavailableDate({ venue: ownVenue, staffMember: sam, unavailableDate: holiday });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only the other date', async () => {
      expect(await firstDatesOf(ownVenue)).toEqual([DENTIST]);
    });

    describe('when the Owner removes the holiday again', () => {
      beforeEach(async () => {
        response = await removeUnavailableDate({ venue: ownVenue, staffMember: sam, unavailableDate: holiday });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });
});
