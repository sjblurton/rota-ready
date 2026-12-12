import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const THIS_WEEK = '2026-01-05';

interface Venue {
  id: string;
  name: string;
}

describe('seeding the busy Venue for the dev User: its Venue, Departments and Staff', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let venues: [Venue, ...Venue[]];
    let departments: [{ id: string; name: string }, ...{ id: string; name: string }[]];
    let kitchenRota: { closedDates: string[] };
    let staffMembers: { targetHours: number | null }[];
    let unavailableDates: unknown;
    let unavailableEveryWeek: unknown;
    let specialDays: unknown;

    async function fromVenue(path: string) {
      return (await app.request('GET', `/api/venues/${venues[0].id}/${path}`, { as: DEV_USER })).json();
    }

    beforeEach(async () => {
      await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
      venues = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as typeof venues;
      departments = (await fromVenue('departments')) as typeof departments;
      [kitchenRota, staffMembers, unavailableDates, unavailableEveryWeek, specialDays] = (await Promise.all(
        [
          `departments/${departments[0].id}/rotas/${THIS_WEEK}`,
          'staff-members',
          'unavailable-dates',
          'unavailable-every-week',
          'special-days',
        ].map(fromVenue),
      )) as [typeof kitchenRota, typeof staffMembers, unknown, unknown, unknown];
    });

    it('builds The Red Lion: a Kitchen closed on Mondays, a Bar, twelve active Staff Members, eleven with Hours, one Unavailable this Week, two next Week and one over Christmas, three Unavailable every week, and four Special Days', () => {
      expect({
        venues: venues.map(({ name }) => name),
        departments: departments.map(({ name }) => name),
        activeStaffMembers: staffMembers.length,
        withHours: staffMembers.filter(({ targetHours }) => targetHours !== null).length,
        kitchenClosed: kitchenRota.closedDates,
        unavailableDates,
        unavailableEveryWeek,
        specialDays,
      }).toMatchObject({
        venues: ['The Red Lion'],
        departments: ['Kitchen', 'Bar'],
        activeStaffMembers: 12,
        withHours: 11,
        kitchenClosed: [THIS_WEEK],
        unavailableDates: [
          { firstDate: '2026-01-07', lastDate: '2026-01-08', note: 'Holiday' },
          { firstDate: '2026-01-12', lastDate: '2026-01-12', note: 'Dentist' },
          { firstDate: '2026-01-15', lastDate: '2026-01-16', note: 'Wedding' },
          { firstDate: '2026-12-21', lastDate: '2026-12-27', note: 'Holiday' },
        ],
        unavailableEveryWeek: [
          { days: 'every_day', startsAt: '22:00', endsAt: null },
          { days: 'monday_to_friday', startsAt: null, endsAt: '12:00' },
          { days: 'friday', startsAt: '18:00', endsAt: null },
        ],
        specialDays: [
          { date: '2025-12-25', note: 'Closed for Christmas' },
          { date: '2026-01-21', note: 'Quiz night' },
          { date: '2026-01-28', note: 'Quiz night' },
          { date: '2026-12-26', note: 'Boxing Day' },
        ],
      });
    });
  });
});
