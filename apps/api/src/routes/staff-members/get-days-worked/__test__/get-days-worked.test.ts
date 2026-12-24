import type { DaysWorked } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const NOW = '2026-12-30T12:00:00.000Z';
const THIS_WEEK = '2026-12-28';

const BANK_HOLIDAYS = [
  { title: 'Christmas Day', date: '2025-12-25' },
  { title: 'Boxing Day', date: '2025-12-26' },
  { title: 'New Year’s Day', date: '2026-01-01' },
  { title: 'Christmas Day', date: '2026-12-25' },
  { title: 'Boxing Day', date: '2026-12-28' },
  { title: 'New Year’s Day', date: '2027-01-01' },
];

function division(name: string) {
  return { division: name, events: BANK_HOLIDAYS.map((event) => ({ ...event, notes: '', bunting: true })) };
}

const GOV_UK = {
  'england-and-wales': division('england-and-wales'),
  scotland: division('scotland'),
  'northern-ireland': division('northern-ireland'),
};

function thisWeekend({ weekends }: DaysWorked) {
  return weekends[0] && [weekends[0].saturday.state, weekends[0].sunday.state];
}

describe('GET /api/venues/:venueId/staff-members/:staffMemberId/days-worked/:weekStart', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let bar: { id: string };
  let barRole: { name: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    barRole = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
  });

  afterEach(() => app.close());

  async function daysWorkedIn(weekStart: string) {
    const response = await app.request(
      'GET',
      `/api/venues/${venue.id}/staff-members/${sam.id}/days-worked/${weekStart}`,
      { as: OWNER },
    );
    return { status: response.status, body: (await response.json()) as DaysWorked };
  }

  async function publishedRotaWith(weekStart: string, days: string[] = []) {
    const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart });
    await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
    for (const day of days) {
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: `${day}T18:00:00.000Z`,
        endsAt: `${day}T23:00:00.000Z`,
      });
    }
    return rota;
  }

  describe('when the Owner opens the Week of New Year', () => {
    let body: DaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2026-11-30', ['2026-12-06']);
      const declinedRota = await publishedRotaWith('2026-12-07');
      const declined = await createShift(app.db, {
        rota: declinedRota,
        staffMemberId: sam.id,
        startsAt: '2026-12-12T18:00:00.000Z',
        endsAt: '2026-12-12T23:00:00.000Z',
      });
      await app.db.shift.update({ where: { id: declined.id }, data: { response: 'declined' } });
      const askedRota = await publishedRotaWith('2026-12-14');
      const askedFor = await createShift(app.db, {
        rota: askedRota,
        staffMemberId: sam.id,
        startsAt: '2026-12-20T18:00:00.000Z',
        endsAt: '2026-12-20T23:00:00.000Z',
      });
      await app.db.shift.update({
        where: { id: askedFor.id },
        data: {
          coverAskedAt: new Date('2026-12-14T09:00:00.000Z'),
          respondedAt: new Date('2026-12-14T09:00:00.000Z'),
        },
      });
      const sentAgain = await createShift(app.db, {
        rota: declinedRota,
        staffMemberId: sam.id,
        startsAt: '2026-12-13T18:00:00.000Z',
        endsAt: '2026-12-13T23:00:00.000Z',
      });
      await app.db.shift.update({
        where: { id: sentAgain.id },
        data: { coverAskedAt: new Date('2026-12-07T09:00:00.000Z'), respondedAt: null },
      });
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-12-21' });
      await createShift(app.db, {
        rota: draft,
        staffMemberId: sam.id,
        startsAt: '2026-12-26T18:00:00.000Z',
        endsAt: '2026-12-26T23:00:00.000Z',
      });
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('says a Shift with a Cover Request or an old Decline is off, so is a Published Rota with no Shift, a request the previous API version reset is worked, and a Draft is no record', () => {
      expect(body.weekends.map(({ saturday, sunday }) => [saturday.date, saturday.state, sunday.state])).toEqual([
        ['2027-01-02', 'no_record', 'no_record'],
        ['2026-12-26', 'no_record', 'no_record'],
        ['2026-12-19', 'off', 'off'],
        ['2026-12-12', 'off', 'worked'],
        ['2026-12-05', 'off', 'worked'],
      ]);
    });

    it('counts the worked days of the four weekends before, among those with a record', () => {
      expect(body.lastWeekendDays).toEqual({ worked: 2, recorded: 6 });
    });
  });

  describe('when the Staff Member works this weekend and a Shift in another Department last weekend', () => {
    let body: DaysWorked;

    beforeEach(async () => {
      await publishedRotaWith(THIS_WEEK, ['2027-01-02']);
      const barRota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: '2026-12-21',
        departmentId: bar.id,
      });
      await createShift(app.db, {
        rota: barRota,
        staffMemberId: sam.id,
        role: barRole.name,
        startsAt: '2026-12-27T18:00:00.000Z',
        endsAt: '2026-12-27T23:00:00.000Z',
      });
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('says working for this weekend, and worked for the Bar Shift', () => {
      expect(body.weekends.slice(0, 2).map(({ saturday, sunday }) => [saturday.state, sunday.state])).toEqual([
        ['working', 'off'],
        ['off', 'worked'],
      ]);
    });

    it('does not tell which Department they worked', () => {
      expect(JSON.stringify(body)).not.toContain(bar.id);
    });
  });

  describe('when the Owner opens the Week of New Year after last year’s Christmas weeks were Published', () => {
    let body: DaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2025-12-22', ['2025-12-26']);
      await publishedRotaWith('2025-12-29', ['2025-12-30']);
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('lists this Week’s big days first, in date order, with what they did last year', () => {
      expect(
        body.bigDays
          .filter(({ inThisWeek }) => inThisWeek)
          .map(({ kind, title, date, lastTime }) => [kind, title, date, lastTime.date, lastTime.state]),
      ).toEqual([
        ['bank_holiday', 'Boxing Day', '2026-12-28', '2025-12-26', 'worked'],
        ['new_years_eve', null, '2026-12-31', '2025-12-31', 'off'],
        ['bank_holiday', 'New Year’s Day', '2027-01-01', '2026-01-01', 'off'],
      ]);
    });

    it('follows with the six most recent before the Week, newest first', () => {
      expect(
        body.bigDays.filter(({ inThisWeek }) => !inThisWeek).map(({ kind, title, date }) => [kind, title, date]),
      ).toEqual([
        ['bank_holiday', 'Christmas Day', '2026-12-25'],
        ['christmas_eve', null, '2026-12-24'],
        ['bank_holiday', 'New Year’s Day', '2026-01-01'],
        ['new_years_eve', null, '2025-12-31'],
        ['bank_holiday', 'Boxing Day', '2025-12-26'],
        ['bank_holiday', 'Christmas Day', '2025-12-25'],
      ]);
    });
  });

  describe('when the Week is ahead and every weekend day counted is worked or still to come', () => {
    let body: DaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2026-12-14', ['2026-12-19', '2026-12-20']);
      await publishedRotaWith('2026-12-21', ['2026-12-26', '2026-12-27']);
      await publishedRotaWith('2026-12-28', ['2027-01-02', '2027-01-03']);
      await publishedRotaWith('2027-01-04', ['2027-01-09', '2027-01-10']);
      ({ body } = await daysWorkedIn('2027-01-11'));
    });

    it('counts the days still to come as worked', () => {
      expect(body.lastWeekendDays).toEqual({ worked: 8, recorded: 8 });
    });
  });

  describe('when a Shift is added after the Rota was published and staff have not been told', () => {
    beforeEach(async () => {
      const rota = await publishedRotaWith(THIS_WEEK);
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2027-01-03T18:00:00.000Z',
        endsAt: '2027-01-03T23:00:00.000Z',
        notified: false,
      });
    });

    it('counts it, like the Shift list does', async () => {
      expect(thisWeekend((await daysWorkedIn(THIS_WEEK)).body)).toEqual(['off', 'working']);
    });
  });

  describe('when a Shift was deleted after the Rota was published and staff have not been told', () => {
    beforeEach(async () => {
      const rota = await publishedRotaWith(THIS_WEEK);
      const shift = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2027-01-03T18:00:00.000Z',
        endsAt: '2027-01-03T23:00:00.000Z',
      });
      await app.db.shift.update({ where: { id: shift.id }, data: { deletedAt: new Date(NOW) } });
    });

    it('does not count it', async () => {
      expect(thisWeekend((await daysWorkedIn(THIS_WEEK)).body)).toEqual(['off', 'off']);
    });
  });

  describe('when the Staff Member has no Published Rota at all', () => {
    let body: DaysWorked;

    beforeEach(async () => {
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('says no record for every day, never off', () => {
      const states = [
        ...body.weekends.flatMap(({ saturday, sunday }) => [saturday.state, sunday.state]),
        ...body.bigDays.map(({ lastTime }) => lastTime.state),
      ];
      expect(new Set(states)).toEqual(new Set(['no_record']));
    });

    it('counts none of the weekend days', () => {
      expect(body.lastWeekendDays).toEqual({ worked: 0, recorded: 0 });
    });
  });
});
