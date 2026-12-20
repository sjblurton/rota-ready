import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createShift, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedSmallVenue } from '#test/small-venue-seed.js';
import { reseedVenueOf } from '#src/dev-seed/reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const OTHER_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const WEEK_START = '2026-01-12';
const MONDAY_9_TO_5 = { startsAt: '2026-01-12T09:00:00.000Z', endsAt: '2026-01-12T17:00:00.000Z' };

interface Venue {
  id: string;
  name: string;
}

describe('reseeding a Venue for the dev User', () => {
  let app: TestApp;
  let otherVenue: Venue;
  let venues: Venue[];

  async function seed() {
    await reseedVenueOf(
      { db: app.db, staffLinkKey: randomBytes(32) },
      { owner: DEV_USER, seedVenue: seedSmallVenue, today: TODAY },
    );
    venues = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as Venue[];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OTHER_OWNER);
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    await createActiveStaffMember(app.db, otherVenue.id, {
      name: 'Alex Hill',
      role: 'Bartender',
      email: 'alex@example.com',
      phone: null,
    });
  });

  afterEach(() => app.close());

  describe('when it is seeded and then seeded again', () => {
    let firstVenueId: string | undefined;
    let otherVenueStaff: unknown;

    beforeEach(async () => {
      await seed();
      firstVenueId = venues[0]?.id;
      await seed();
      const response = await app.request('GET', `/api/venues/${otherVenue.id}/staff-members`, { as: OTHER_OWNER });
      otherVenueStaff = await response.json();
    });

    it("rebuilds the dev User's one Venue and leaves another User's Venue untouched", () => {
      expect({
        devVenues: venues.map(({ id, name }) => ({ name, rebuilt: id !== firstVenueId })),
        otherVenueStaff,
      }).toMatchObject({
        devVenues: [{ name: 'The Red Lion', rebuilt: true }],
        otherVenueStaff: [{ name: 'Alex Hill' }],
      });
    });
  });

  describe('when a Removed Shift was sent with Send Updates and it is seeded again', () => {
    let firstVenueId: string | undefined;

    beforeEach(async () => {
      await seed();
      const [venue] = venues;
      if (!venue) {
        throw new Error('The dev User has no Venue');
      }
      firstVenueId = venue.id;
      const sam = await app.db.staffMember.findFirstOrThrow({ where: { venueId: venue.id } });
      const kitchen = await app.db.department.findFirstOrThrow({ where: { venueId: venue.id } });
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      const shift = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      const rotaPath = `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
      await app.request('POST', `${rotaPath}/publish`, { as: DEV_USER });
      await app.request('DELETE', `${rotaPath}/shifts/${shift.id}`, { as: DEV_USER });
      await app.request('POST', `${rotaPath}/send-updates`, { as: DEV_USER });
      await seed();
    });

    it("rebuilds the dev User's Venue", () => {
      expect(venues.map(({ id }) => id !== firstVenueId)).toStrictEqual([true]);
    });
  });
});
