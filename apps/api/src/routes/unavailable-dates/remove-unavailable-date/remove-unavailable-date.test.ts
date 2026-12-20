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
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    holiday = await addUnavailableDate({
      venueId: ownVenue.id,
      staffMemberId: sam.id,
      body: { firstDate: HOLIDAY_START },
    });
  });

  afterEach(() => app.close());

  type UnavailableDatePathArguments = { venueId: string; staffMemberId: string; unavailableDateId: string };

  function unavailableDatePath({ venueId, staffMemberId, unavailableDateId }: UnavailableDatePathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates/${unavailableDateId}`;
  }

  type AddUnavailableDateArguments = { venueId: string; staffMemberId: string; body: object; as?: typeof OWNER };

  async function addUnavailableDate({
    venueId,
    staffMemberId,
    body,
    as = OWNER,
  }: AddUnavailableDateArguments): Promise<UnavailableDate> {
    const added = await app.request('POST', `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates`, {
      as,
      body,
    });
    return added.json() as Promise<UnavailableDate>;
  }

  type RemoveUnavailableDateArguments = {
    venueId: string;
    staffMemberId: string;
    unavailableDateId: string;
    as?: typeof OWNER;
  };

  function removeUnavailableDate({
    venueId,
    staffMemberId,
    unavailableDateId,
    as = OWNER,
  }: RemoveUnavailableDateArguments) {
    return app.request('DELETE', unavailableDatePath({ venueId, staffMemberId, unavailableDateId }), { as });
  }

  async function firstDatesOf(venueId: string, as = OWNER) {
    const list = (await (
      await app.request('GET', `/api/venues/${venueId}/unavailable-dates`, { as })
    ).json()) as UnavailableDate[];
    return list.map(({ firstDate }) => firstDate);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request(
        'DELETE',
        unavailableDatePath({ venueId: ownVenue.id, staffMemberId: sam.id, unavailableDateId: holiday.id }),
      );
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await removeUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        unavailableDateId: holiday.id,
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the date', async () => {
      expect(await firstDatesOf(ownVenue.id)).toEqual([HOLIDAY_START]);
    });
  });

  describe("when the Owner removes another venue's date through their own venue", () => {
    let anchorJo: StaffMember;
    let anchorHoliday: UnavailableDate;

    beforeEach(async () => {
      anchorJo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      anchorHoliday = await addUnavailableDate({
        venueId: otherVenue.id,
        staffMemberId: anchorJo.id,
        body: { firstDate: HOLIDAY_START },
        as: OTHER_OWNER,
      });
      response = await removeUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: anchorJo.id,
        unavailableDateId: anchorHoliday.id,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("keeps the other venue's date", async () => {
      expect(await firstDatesOf(otherVenue.id, OTHER_OWNER)).toEqual([HOLIDAY_START]);
    });
  });

  describe("when the Owner removes Sam's date through another of their Staff Members", () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      response = await removeUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: jo.id,
        unavailableDateId: holiday.id,
      });
    });

    it('responds with 404 and keeps the date', async () => {
      expect([response.status, await firstDatesOf(ownVenue.id)]).toEqual([404, [HOLIDAY_START]]);
    });
  });

  describe.each([
    {
      case: 'the Staff Member id',
      path: () => unavailableDatePath({ venueId: ownVenue.id, staffMemberId: 'sam', unavailableDateId: holiday.id }),
    },
    {
      case: 'the date id',
      path: () => unavailableDatePath({ venueId: ownVenue.id, staffMemberId: sam.id, unavailableDateId: 'holiday' }),
    },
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
      await addUnavailableDate({ venueId: ownVenue.id, staffMemberId: sam.id, body: { firstDate: DENTIST } });
      response = await removeUnavailableDate({
        venueId: ownVenue.id,
        staffMemberId: sam.id,
        unavailableDateId: holiday.id,
      });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only the other date', async () => {
      expect(await firstDatesOf(ownVenue.id)).toEqual([DENTIST]);
    });

    describe('when the Owner removes the holiday again', () => {
      beforeEach(async () => {
        response = await removeUnavailableDate({
          venueId: ownVenue.id,
          staffMemberId: sam.id,
          unavailableDateId: holiday.id,
        });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });
});
