import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { saveBankHolidayCopy } from '#src/modules/bank-holidays/bank-holiday-data.js';
import { buildReadyMadeVenue } from '#src/ready-made-venue/build-ready-made-venue.js';

const OWNER = { id: '5c1d9e7a-2b3f-4a60-9d8e-7f6a5b4c3d2e', email: 'visitor@example.com' };
const OTHER_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
const TODAY = '2026-01-07';
const REAL_COPY = {
  england_and_wales: [{ date: '2026-12-25', title: 'Christmas Day' }],
  scotland: [],
  northern_ireland: [],
};
const REAL_COPY_REFRESH_AFTER = new Date('2026-01-08T09:00:00.000Z');
const NOW = '2026-01-07T12:00:00.000Z';

interface Venue {
  id: string;
  name: string;
}

allowSlowHooks();

describe('building the ready-made Venue', () => {
  let app: TestApp;
  let anchor: Venue;

  async function venuesOf(owner: { id: string; email: string }) {
    return (await (await app.request('GET', '/api/venues', { as: owner })).json()) as Venue[];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OTHER_OWNER);
    anchor = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    await createActiveStaffMember(app.db, anchor.id, {
      name: 'Alex Hill',
      role: 'Bartender',
      email: 'alex@example.com',
      phone: null,
    });
    await saveBankHolidayCopy(app.db, REAL_COPY, REAL_COPY_REFRESH_AFTER);
    await app.db.$executeRawUnsafe(`
      CREATE FUNCTION refuse_any_change_to_the_copy() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'the shared Bank Holidays copy was written'; END $$`);
    await app.db.$executeRawUnsafe(
      'CREATE TRIGGER refuse_any_change_to_the_copy BEFORE INSERT OR UPDATE OR DELETE ON bank_holiday_copies FOR EACH STATEMENT EXECUTE FUNCTION refuse_any_change_to_the_copy()',
    );
  });

  afterEach(async () => {
    await app.db.$executeRawUnsafe('DROP TRIGGER refuse_any_change_to_the_copy ON bank_holiday_copies');
    await app.db.$executeRawUnsafe('DROP FUNCTION refuse_any_change_to_the_copy()');
    await app.close();
  });

  describe('when an Owner who has no Venue yet is given one', () => {
    let built: Venue;

    beforeEach(async () => {
      built = await buildReadyMadeVenue({ db: app.db, staffLinkKey: randomBytes(32), owner: OWNER, today: TODAY });
    });

    it("gives the Owner The Red Lion with its Staff, makes no other User, and leaves the other Owner's Venue alone", async () => {
      const staff = (await (
        await app.request('GET', `/api/venues/${built.id}/staff-members`, { as: OWNER })
      ).json()) as unknown[];
      expect({
        ownersVenues: await venuesOf(OWNER),
        hasStaff: staff.length > 5,
        users: await app.db.user.count(),
        otherOwnersVenues: await venuesOf(OTHER_OWNER),
      }).toMatchObject({
        ownersVenues: [{ id: built.id, name: 'The Red Lion' }],
        hasStaff: true,
        users: 2,
        otherOwnersVenues: [{ id: anchor.id, name: 'The Anchor' }],
      });
    });
  });
});
