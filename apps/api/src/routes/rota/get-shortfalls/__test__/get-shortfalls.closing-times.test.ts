import { draftEventName, unavailableDaysSchema } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WINTER = { weekStart: '2026-01-12', tuesday: '2026-01-13', wednesday: '2026-01-14' };
const SUMMER = { weekStart: '2026-07-13', tuesday: '2026-07-14', wednesday: '2026-07-15' };
const { tuesday, wednesday } = unavailableDaysSchema.enum;
const ALL_WEDNESDAY = { days: wednesday, startsAt: null, endsAt: null };
const TUESDAY_UNTIL_18_00 = { days: tuesday, startsAt: null, endsAt: '18:00' };
const TUESDAY_UNTIL_18_15 = { days: tuesday, startsAt: null, endsAt: '18:15' };
const TUESDAY_FROM_22_30 = { days: tuesday, startsAt: '22:30', endsAt: null };
const TEAM = [
  { name: 'Ann', entry: ALL_WEDNESDAY },
  { name: 'Bo', entry: TUESDAY_UNTIL_18_00 },
  { name: 'Cal', entry: TUESDAY_UNTIL_18_15 },
  { name: 'Dee', entry: TUESDAY_FROM_22_30 },
];

const CLOSINGS = [
  { closesAt: '22:00', week: WINTER, unavailable: ['Cal'] },
  { closesAt: '00:00', week: WINTER, unavailable: ['Ann', 'Cal', 'Dee'] },
  { closesAt: '01:00', week: WINTER, unavailable: ['Ann', 'Cal', 'Dee'] },
  { closesAt: '22:00', week: SUMMER, unavailable: ['Cal'] },
  { closesAt: '01:00', week: SUMMER, unavailable: ['Ann', 'Cal', 'Dee'] },
];

const timeColumn = (value: string | null) => (value === null ? null : new Date(`1970-01-01T${value}:00Z`));

interface Person {
  name: string;
  reasons: unknown[];
}

describe.each(CLOSINGS)(
  'Shift Need reasons when the Department closes at $closesAt in the Week of $week.weekStart',
  ({ closesAt, week, unavailable }) => {
    let app: TestApp;
    let path: string;
    let people: Person[];

    const refused = () => people.filter(({ reasons }) => reasons.length > 0);

    beforeEach(async () => {
      app = await startTestApp();
      await createUser(app.db, OWNER);
      const venue = await createVenueFor(app.db, OWNER.id, {
        name: 'The Crown',
        timeZone: 'Europe/London',
        closeDownMinutes: 30,
        firstDepartment: 'Kitchen',
      });
      await moveVenueToPreview(app.db, venue.id);
      path = await firstDepartmentPath(app.db, venue.id);
      for (const { name, entry } of TEAM) {
        const { id } = await createActiveStaffMember(app.db, venue.id, {
          name,
          role: 'Chef',
          email: null,
          phone: null,
        });
        await app.db.unavailableEveryWeek.create({
          data: {
            staffMemberId: id,
            days: entry.days,
            startsAt: timeColumn(entry.startsAt),
            endsAt: timeColumn(entry.endsAt),
          },
        });
      }
      await app.request('PUT', `${path}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [1, 2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt }] },
      });
      const need = await createShiftNeed(app.db, { venueId: venue.id, roleName: 'Chef' });
      await app.db.shiftNeed.update({
        where: { id: need.id },
        data: { weekday: 2, startsAt: new Date('1970-01-01T18:00:00Z'), endsAt: null },
      });
      const response = await app.request('GET', `${path}/rotas/${week.weekStart}/shift-need-shortfalls`, { as: OWNER });
      const [shortfall] = (await response.json()) as { people: Person[] }[];
      people = shortfall?.people ?? [];
    });

    afterEach(() => app.close());

    it('finds who is Unavailable for a Shift until close', () => {
      expect(
        refused()
          .map(({ name }) => name)
          .toSorted(),
      ).toEqual(unavailable);
    });

    describe('and the draft proposes that Shift for each of them', () => {
      let refusedWith: unknown[];

      beforeEach(async () => {
        const inNameOrder = TEAM.map(({ name }) => name);
        const proposals = unavailable.map((name) => ({
          staff_member: `s${inNameOrder.indexOf(name) + 1}`,
          date: week.tuesday,
          start: '18:00',
          end: 'close',
          role: 'Chef',
        }));
        app.answerModel.callToolWith([proposals]);
        const drafting = await app.request('POST', `${path}/rotas/${week.weekStart}/draft`, { as: OWNER, body: {} });
        refusedWith = (await drafting.text())
          .split('\n\n')
          .filter((frame) => frame.startsWith(`event: ${draftEventName.skipped}`))
          .map((frame) => (JSON.parse(frame.split('\ndata: ', 2)[1] ?? '{}') as { reasons: unknown[] }).reasons);
      });

      it('gives the reasons the draft refuses it with', () => {
        expect(refusedWith).toEqual(unavailable.map((name) => people.find((person) => person.name === name)?.reasons));
      });
    });
  },
);
