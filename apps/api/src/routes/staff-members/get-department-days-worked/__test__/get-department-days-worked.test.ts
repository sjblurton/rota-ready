import type { DepartmentDaysWorked } from '@rota-ready/shared';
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
  firstDepartmentOf,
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

function thisWeekend({ weekends }: DepartmentDaysWorked) {
  return weekends[0] && [weekends[0].saturday, weekends[0].sunday];
}

describe('GET /api/venues/:venueId/departments/:departmentId/staff-members/:staffMemberId/days-worked/:weekStart', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let barRole: { name: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    barRole = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
  });

  afterEach(() => app.close());

  async function daysWorkedIn(weekStart: string) {
    const response = await app.request(
      'GET',
      `/api/venues/${venue.id}/departments/${kitchen.id}/staff-members/${sam.id}/days-worked/${weekStart}`,
      { as: OWNER },
    );
    return { status: response.status, body: (await response.json()) as DepartmentDaysWorked };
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
    let body: DepartmentDaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2026-11-30', ['2026-12-06']);
      const earlierRota = await publishedRotaWith('2026-12-07');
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
        rota: earlierRota,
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

    it('gives the 4 Weeks, newest first, counting the Draft, and not a Shift they asked for cover on', () => {
      expect(
        body.weekends.map(({ weekStart, isDraft, saturday, sunday }) => [weekStart, isDraft, saturday, sunday]),
      ).toEqual([
        ['2026-12-28', true, 'off', 'off'],
        ['2026-12-21', true, 'worked', 'off'],
        ['2026-12-14', false, 'off', 'off'],
        ['2026-12-07', false, 'off', 'worked'],
      ]);
    });
  });

  describe('when the Staff Member works this weekend and a Shift in another Department last weekend', () => {
    let body: DepartmentDaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2026-12-21');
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

    it('says planned for this weekend, and worked for the Bar Shift', () => {
      expect(body.weekends.slice(0, 2).map(({ saturday, sunday }) => [saturday, sunday])).toEqual([
        ['planned', 'off'],
        ['off', 'worked'],
      ]);
    });

    it('does not tell which Department they worked', () => {
      expect(JSON.stringify(body)).not.toContain(bar.id);
    });
  });

  describe('when the Owner opens the Week of New Year after last year’s Christmas weeks were Published', () => {
    let body: DepartmentDaysWorked;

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
        ['bank_holiday', 'Boxing Day', '2026-12-28', '2025-12-28', 'no_record'],
        ['new_years_eve', null, '2026-12-31', '2025-12-31', 'off'],
        ['bank_holiday', 'New Year’s Day', '2027-01-01', '2026-01-01', 'off'],
      ]);
    });

    it('follows with the six most recent before the Week, newest first', () => {
      expect(
        body.bigDays.filter(({ inThisWeek }) => !inThisWeek).map(({ kind, title, date }) => [kind, title, date]),
      ).toEqual([
        ['bank_holiday', 'Boxing Day', '2026-12-26'],
        ['bank_holiday', 'Christmas Day', '2026-12-25'],
        ['christmas_eve', null, '2026-12-24'],
        ['bank_holiday', 'New Year’s Day', '2026-01-01'],
        ['new_years_eve', null, '2025-12-31'],
        ['bank_holiday', 'Boxing Day', '2025-12-26'],
      ]);
    });
  });

  describe('when Christmas Day falls on a Saturday, after a Christmas Day they worked', () => {
    let christmasDay: DepartmentDaysWorked['bigDays'][number] | undefined;

    beforeEach(async () => {
      await publishedRotaWith('2026-12-21', ['2026-12-25']);
      const { body } = await daysWorkedIn('2027-12-20');
      christmasDay = body.bigDays.find(({ date }) => date === '2027-12-25');
    });

    it('lists it on its own date, worked last time', () => {
      expect([christmasDay?.inThisWeek, christmasDay?.lastTime]).toEqual([
        true,
        { date: '2026-12-25', state: 'worked' },
      ]);
    });
  });

  describe('when the Week is ahead and every weekend has a Shift', () => {
    let body: DepartmentDaysWorked;

    beforeEach(async () => {
      await publishedRotaWith('2026-12-14', ['2026-12-19', '2026-12-20']);
      await publishedRotaWith('2026-12-21', ['2026-12-26', '2026-12-27']);
      await publishedRotaWith('2026-12-28', ['2027-01-02', '2027-01-03']);
      await publishedRotaWith('2027-01-04', ['2027-01-09', '2027-01-10']);
      ({ body } = await daysWorkedIn('2027-01-11'));
    });

    it('says planned for the days still to come', () => {
      expect(body.weekends.map(({ saturday, sunday }) => [saturday, sunday])).toEqual([
        ['off', 'off'],
        ['planned', 'planned'],
        ['planned', 'planned'],
        ['worked', 'worked'],
      ]);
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
      expect(thisWeekend((await daysWorkedIn(THIS_WEEK)).body)).toEqual(['off', 'planned']);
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
    let body: DepartmentDaysWorked;

    beforeEach(async () => {
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('says off for the Week on screen, which they would be listed on', () => {
      expect(body.weekends).toEqual([{ weekStart: THIS_WEEK, isDraft: true, saturday: 'off', sunday: 'off' }]);
    });

    it('says no record for every big day, never off', () => {
      expect(new Set(body.bigDays.map(({ lastTime }) => lastTime.state))).toEqual(new Set(['no_record']));
    });
  });

  describe('when a big day’s Shift that needed cover has been given to them and not sent yet', () => {
    let body: DepartmentDaysWorked;

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, { ...SAM, name: 'Jo Bloggs', email: null });
      const rota = await publishedRotaWith('2026-12-21');
      const shift = await createShift(app.db, {
        rota,
        staffMemberId: jo.id,
        startsAt: '2026-12-25T18:00:00.000Z',
        endsAt: '2026-12-25T23:00:00.000Z',
      });
      const asked = new Date('2026-12-20T10:00:00.000Z');
      await app.db.shift.update({
        where: { id: shift.id },
        data: { coverAskedAt: asked, respondedAt: asked, staffMemberId: sam.id },
      });
      ({ body } = await daysWorkedIn(THIS_WEEK));
    });

    it('counts it for them', () => {
      expect(body.bigDays.find(({ date }) => date === '2026-12-25')?.lastTime.state).toBe('worked');
    });
  });
});
