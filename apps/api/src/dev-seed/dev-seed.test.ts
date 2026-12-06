import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const OTHER_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const LAST_WEEK = '2025-12-29';
const THIS_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const WEEK_AFTER = '2026-01-19';

function govUkWith(bankHoliday: { title: string; date: string }) {
  const division = (name: string) => ({ division: name, events: [{ ...bankHoliday, notes: '', bunting: true }] });
  return {
    'england-and-wales': division('england-and-wales'),
    scotland: division('scotland'),
    'northern-ireland': division('northern-ireland'),
  };
}

interface Venue {
  id: string;
  name: string;
}

interface RotaShift {
  response: string;
  changed: boolean;
  untilClose: boolean;
  startsAt: string;
  endsAt: string;
}

interface Rota {
  status: string;
  shifts: RotaShift[];
  removedShifts: unknown[];
  closedDates: string[];
}

describe('reseeding the busy Venue for the dev User', () => {
  let app: TestApp;
  let otherVenue: Venue;
  let venues: Venue[];
  let departments: { id: string; name: string }[];

  async function seed() {
    await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
    venues = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as Venue[];
  }

  function venuePath() {
    return `/api/venues/${venues[0]?.id}`;
  }

  async function rotasOf(weekStart: string) {
    return Promise.all(
      departments.map(async ({ id }) => {
        const response = await app.request('GET', `${venuePath()}/departments/${id}/rotas/${weekStart}`, {
          as: DEV_USER,
        });
        return (await response.json()) as Rota;
      }),
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OTHER_OWNER);
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    await createActiveStaffMember(app.db, otherVenue, {
      name: 'Alex Hill',
      role: 'Bartender',
      email: 'alex@example.com',
      phone: null,
    });
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let rotasByWeek: Map<string, Rota[]>;
    let staffMembers: unknown[];
    let unavailableDates: unknown;
    let unavailableEveryWeek: unknown;
    let specialDays: unknown;

    async function listOfVenue(list: string) {
      return (await app.request('GET', `${venuePath()}/${list}`, { as: DEV_USER })).json();
    }

    beforeEach(async () => {
      await seed();
      departments = (await listOfVenue('departments')) as typeof departments;
      const weeks = [LAST_WEEK, THIS_WEEK, NEXT_WEEK, WEEK_AFTER];
      rotasByWeek = new Map(
        await Promise.all(weeks.map(async (weekStart) => [weekStart, await rotasOf(weekStart)] as const)),
      );
      [staffMembers, unavailableDates, unavailableEveryWeek, specialDays] = (await Promise.all(
        ['staff-members', 'unavailable-dates', 'unavailable-every-week', 'special-days'].map(listOfVenue),
      )) as [unknown[], unknown, unknown, unknown];
    });

    function rotasOfWeek(weekStart: string) {
      return rotasByWeek.get(weekStart) ?? [];
    }

    it('builds The Red Lion: a Kitchen closed on Mondays, a Bar, eleven active Staff Members, one Unavailable this Week, two Unavailable every week, and a Special Day', () => {
      expect({
        venues: venues.map(({ name }) => name),
        departments: departments.map(({ name }) => name),
        activeStaffMembers: staffMembers.length,
        kitchenClosed: rotasOfWeek(THIS_WEEK)[0]?.closedDates,
        unavailableDates,
        unavailableEveryWeek,
        specialDays,
      }).toMatchObject({
        venues: ['The Red Lion'],
        departments: ['Kitchen', 'Bar'],
        activeStaffMembers: 11,
        kitchenClosed: [THIS_WEEK],
        unavailableDates: [{ firstDate: '2026-01-07', lastDate: '2026-01-08' }],
        unavailableEveryWeek: [
          { days: 'every_day', startsAt: '22:00', endsAt: null },
          { days: 'monday_to_friday', startsAt: null, endsAt: '12:00' },
        ],
        specialDays: [{ date: '2026-01-21', note: 'Quiz night' }],
      });
    });

    it('dates the Weeks from today: last, this and next Week Published, the Week after a Draft', () => {
      const weeks = [...rotasByWeek].map(([weekStart, rotas]) => ({
        weekStart,
        statuses: rotas.map(({ status }) => status),
        shifts: rotas.flatMap(({ shifts }) => shifts).length,
      }));
      expect(weeks).toEqual([
        { weekStart: LAST_WEEK, statuses: ['published', 'published'], shifts: 43 },
        { weekStart: THIS_WEEK, statuses: ['published', 'published'], shifts: 42 },
        { weekStart: NEXT_WEEK, statuses: ['published', 'published'], shifts: 43 },
        { weekStart: WEEK_AFTER, statuses: ['draft', 'draft'], shifts: 43 },
      ]);
    });

    it('answers every Shift last Week, and mixes answers this Week with one Changed and one Removed Shift among Overnight and Until Close Shifts', () => {
      const lastWeek = rotasOfWeek(LAST_WEEK).flatMap((rota) => rota.shifts);
      const thisWeek = rotasOfWeek(THIS_WEEK);
      const shifts = thisWeek.flatMap((rota) => rota.shifts);
      expect({
        lastWeekResponses: new Set(lastWeek.map(({ response }) => response)),
        thisWeekResponses: new Set(shifts.map(({ response }) => response)),
        changed: shifts.filter(({ changed }) => changed).length,
        removed: thisWeek.flatMap((rota) => rota.removedShifts).length,
        untilClose: shifts.some(({ untilClose }) => untilClose),
        overnight: shifts.some(({ startsAt, endsAt }) => startsAt.slice(0, 10) !== endsAt.slice(0, 10)),
      }).toEqual({
        lastWeekResponses: new Set(['confirmed', 'declined']),
        thisWeekResponses: new Set(['confirmed', 'declined', 'pending']),
        changed: 1,
        removed: 1,
        untilClose: true,
        overnight: true,
      });
    });

    describe('when a copy of the Bank Holidays is saved and it is seeded again', () => {
      let devBankHolidays: unknown;

      beforeEach(async () => {
        app.govUk.answerWith(govUkWith({ title: 'Earlier copy', date: '2026-01-12' }));
        await app.request('GET', `/api/venues/${otherVenue.id}/bank-holidays`, { as: OTHER_OWNER });
        app.govUk.answerWith(govUkWith({ title: 'Fresh from gov.uk', date: '2026-01-14' }));
        await seed();
        devBankHolidays = await (await app.request('GET', `${venuePath()}/bank-holidays`, { as: DEV_USER })).json();
      });

      it("asks gov.uk again the first time the dev Venue's Bank Holidays are needed", () => {
        expect(devBankHolidays).toEqual({
          area: 'england_and_wales',
          upcoming: [{ title: 'Fresh from gov.uk', date: '2026-01-14' }],
        });
      });
    });

    describe('when it is seeded again', () => {
      let firstVenueId: string | undefined;
      let otherVenueStaff: unknown;

      beforeEach(async () => {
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
  });
});
