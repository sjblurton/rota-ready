import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SUSAN = { name: 'Susan Clarke', role: 'Bar', email: 'susan@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const SCHOOL_RUN = { days: 'monday_to_friday', time: 'before', endsAt: '12:00' };
const TUESDAYS = { days: 'tuesday', time: 'all_day' };

type Venue = { id: string };
type StaffMember = { id: string };
type EveryWeek = { id: string; days: string };

describe('DELETE /api/venues/:venueId/staff-members/:staffMemberId/unavailable-every-week/:unavailableEveryWeekId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: Venue;
  let otherVenue: Venue;
  let susan: StaffMember;
  let schoolRun: EveryWeek;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    susan = await createActiveStaffMember(app.db, ownVenue.id, SUSAN);
    schoolRun = await addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body: SCHOOL_RUN });
  });

  afterEach(() => app.close());

  type EveryWeekEntryPathArguments = { venueId: string; staffMemberId: string; entryId: string };

  function everyWeekEntryPath({ venueId, staffMemberId, entryId }: EveryWeekEntryPathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-every-week/${entryId}`;
  }

  type AddEveryWeekArguments = { venueId: string; staffMemberId: string; body: object; as?: typeof OWNER };

  async function addEveryWeek({ venueId, staffMemberId, body, as = OWNER }: AddEveryWeekArguments): Promise<EveryWeek> {
    const added = await app.request(
      'POST',
      `/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-every-week`,
      { as, body },
    );
    return added.json() as Promise<EveryWeek>;
  }

  type RemoveEveryWeekArguments = { venueId: string; staffMemberId: string; entryId: string; as?: typeof OWNER };

  function removeEveryWeek({ venueId, staffMemberId, entryId, as = OWNER }: RemoveEveryWeekArguments) {
    return app.request('DELETE', everyWeekEntryPath({ venueId, staffMemberId, entryId }), { as });
  }

  async function daysOf(venueId: string, as = OWNER) {
    const list = (await (
      await app.request('GET', `/api/venues/${venueId}/unavailable-every-week`, { as })
    ).json()) as EveryWeek[];
    return list.map(({ days }) => days);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request(
        'DELETE',
        everyWeekEntryPath({ venueId: ownVenue.id, staffMemberId: susan.id, entryId: schoolRun.id }),
      );
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await removeEveryWeek({
        venueId: ownVenue.id,
        staffMemberId: susan.id,
        entryId: schoolRun.id,
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('keeps the entry', async () => {
      expect(await daysOf(ownVenue.id)).toEqual(['monday_to_friday']);
    });
  });

  describe("when the Owner removes another venue's entry through their own venue", () => {
    let anchorJo: StaffMember;
    let anchorEntry: EveryWeek;

    beforeEach(async () => {
      anchorJo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      anchorEntry = await addEveryWeek({
        venueId: otherVenue.id,
        staffMemberId: anchorJo.id,
        body: TUESDAYS,
        as: OTHER_OWNER,
      });
      response = await removeEveryWeek({ venueId: ownVenue.id, staffMemberId: anchorJo.id, entryId: anchorEntry.id });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("keeps the other venue's entry", async () => {
      expect(await daysOf(otherVenue.id, OTHER_OWNER)).toEqual(['tuesday']);
    });
  });

  describe("when the Owner removes Susan's entry through another of their Staff Members", () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      response = await removeEveryWeek({ venueId: ownVenue.id, staffMemberId: jo.id, entryId: schoolRun.id });
    });

    it('responds with 404 and keeps the entry', async () => {
      expect([response.status, await daysOf(ownVenue.id)]).toEqual([404, ['monday_to_friday']]);
    });
  });

  describe.each([
    {
      case: 'the Staff Member id',
      path: () => everyWeekEntryPath({ venueId: ownVenue.id, staffMemberId: 'susan', entryId: schoolRun.id }),
    },
    {
      case: 'the entry id',
      path: () => everyWeekEntryPath({ venueId: ownVenue.id, staffMemberId: susan.id, entryId: 'school-run' }),
    },
  ])('when $case is not a uuid', ({ path }) => {
    beforeEach(async () => {
      response = await app.request('DELETE', path(), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner removes the school run and keeps Tuesdays', () => {
    beforeEach(async () => {
      await addEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, body: TUESDAYS });
      response = await removeEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, entryId: schoolRun.id });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only Tuesdays', async () => {
      expect(await daysOf(ownVenue.id)).toEqual(['tuesday']);
    });

    describe('when the Owner removes the school run again', () => {
      beforeEach(async () => {
        response = await removeEveryWeek({ venueId: ownVenue.id, staffMemberId: susan.id, entryId: schoolRun.id });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });
});
