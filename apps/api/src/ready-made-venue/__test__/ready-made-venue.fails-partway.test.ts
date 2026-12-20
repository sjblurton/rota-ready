import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { buildReadyMadeVenue } from '#src/ready-made-venue/build-ready-made-venue.js';

const OWNER = { id: '5c1d9e7a-2b3f-4a60-9d8e-7f6a5b4c3d2e', email: 'visitor@example.com' };
const OTHER_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface Venue {
  id: string;
  name: string;
}

allowSlowHooks();

describe('building the ready-made Venue when the database refuses a Shift partway through', () => {
  let app: TestApp;
  let anchor: Venue;
  let failure: unknown;

  async function venuesOf(owner: { id: string; email: string }) {
    return (await (await app.request('GET', '/api/venues', { as: owner })).json()) as Venue[];
  }

  async function buildFor(owner: { id: string; email: string }) {
    try {
      await buildReadyMadeVenue({ db: app.db, staffLinkKey: randomBytes(32), owner, today: TODAY });
      return null;
    } catch (error) {
      return error;
    }
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    anchor = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    await createActiveStaffMember(app.db, anchor.id, {
      name: 'Alex Hill',
      role: 'Bartender',
      email: 'alex@example.com',
      phone: null,
    });
    await app.db.$executeRawUnsafe(`
      CREATE FUNCTION refuse_every_shift() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'the database refuses this Shift'; END $$`);
    await app.db.$executeRawUnsafe(
      'CREATE TRIGGER refuse_every_shift BEFORE INSERT ON shifts FOR EACH ROW EXECUTE FUNCTION refuse_every_shift()',
    );
  });

  afterEach(async () => {
    await app.db.$executeRawUnsafe('DROP TRIGGER refuse_every_shift ON shifts');
    await app.db.$executeRawUnsafe('DROP FUNCTION refuse_every_shift()');
    await app.close();
  });

  describe('when an Owner with no Venue is given one', () => {
    beforeEach(async () => {
      failure = await buildFor(OWNER);
    });

    it('fails with the database error', () => {
      expect(String(failure)).toContain('the database refuses this Shift');
    });

    it('leaves the Owner with no Venue', async () => {
      expect(await venuesOf(OWNER)).toEqual([]);
    });

    it("leaves the other Owner's Venue and its Staff alone", async () => {
      const staff = (await (
        await app.request('GET', `/api/venues/${anchor.id}/staff-members`, { as: OTHER_OWNER })
      ).json()) as {
        name: string;
      }[];
      expect(staff.map(({ name }) => name)).toEqual(['Alex Hill']);
    });

    it("leaves no Venue, Staff Member or Role behind in the database but the other Owner's", async () => {
      const counts = await Promise.all([app.db.venue.count(), app.db.staffMember.count(), app.db.role.count()]);
      expect(counts).toEqual([1, 1, 1]);
    });
  });

  describe('when an Owner who already has a Venue is given one', () => {
    beforeEach(async () => {
      failure = await buildFor(OTHER_OWNER);
    });

    it('refuses, as an Owner has one Venue', () => {
      expect(String(failure)).toContain('venue_already_exists');
    });

    it('keeps the Venue the Owner already had, and builds no other', async () => {
      expect(await venuesOf(OTHER_OWNER)).toMatchObject([{ id: anchor.id, name: 'The Anchor' }]);
    });
  });

  describe('when removing the half-built Venue fails too', () => {
    beforeEach(async () => {
      await app.db.$executeRawUnsafe(`
        CREATE FUNCTION refuse_to_delete_a_venue() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'the database refuses to delete this Venue'; END $$`);
      await app.db.$executeRawUnsafe(
        'CREATE TRIGGER refuse_to_delete_a_venue BEFORE DELETE ON venues FOR EACH ROW EXECUTE FUNCTION refuse_to_delete_a_venue()',
      );
      failure = await buildFor(OWNER);
      await app.db.$executeRawUnsafe('DROP TRIGGER refuse_to_delete_a_venue ON venues');
      await app.db.$executeRawUnsafe('DROP FUNCTION refuse_to_delete_a_venue()');
    });

    it('throws both errors', () => {
      expect((failure as AggregateError).errors.map(String).join('|')).toMatch(
        /the database refuses this Shift.*the database refuses to delete this Venue/s,
      );
    });
  });
});
