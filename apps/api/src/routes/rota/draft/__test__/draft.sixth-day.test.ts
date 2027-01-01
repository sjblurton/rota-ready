import { addDays, rotaStatus } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const WEEK_AFTER = '2026-01-19';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];
const MONDAY_TO_SATURDAY = [0, 1, 2, 3, 4, 5];
const TWO_WEEKS_AGO = '2025-12-29';
const THREE_WEEKS_AGO = '2025-12-22';
const SATURDAY = addDays(NEXT_WEEK, 5);

const proposalOn = (day: number) => ({
  staff_member: 's1',
  date: addDays(NEXT_WEEK, day),
  start: '12:00',
  end: '18:00',
  role: SAM.role,
});

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

function shiftStartsIn(body: string) {
  return body
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: shift'))
    .map((frame) => (JSON.parse(frame.split('\ndata: ', 2)[1] ?? '{}') as { startsAt: string }).startsAt);
}

function skippedCodesIn(body: string) {
  return body
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: skipped'))
    .flatMap((frame) => {
      const { date, reasons } = JSON.parse(frame.split('\ndata: ', 2)[1] ?? '{}') as {
        date: string;
        reasons: { code: string }[];
      };
      return reasons.map(({ code }) => `${date} ${code}`);
    });
}

describe('Draft with AI and a sixth working day', () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;
  let sam: { id: string };
  let body: string;

  type SamWorksArguments = { weekStart: string; days: number[]; departmentId?: string; role?: string };

  async function samWorks({ weekStart, days, departmentId, role }: SamWorksArguments) {
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart, departmentId });
    for (const day of days) {
      const date = addDays(weekStart, day);
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: `${date}T08:00:00.000Z`,
        endsAt: `${date}T11:00:00.000Z`,
        ...(role && { role }),
      });
    }
  }

  async function samWorkedPublished(week: SamWorksArguments) {
    await samWorks(week);
    await app.db.rota.updateMany({
      where: { weekStart: new Date(`${week.weekStart}T00:00:00Z`) },
      data: { status: rotaStatus.published, publishedAt: new Date('2025-12-22T09:00:00.000Z') },
    });
  }

  async function draft(days: number[]) {
    app.answerModel.callToolWith([days.map(proposalOn)]);
    const response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    body = await response.text();
  }

  const fairness = () => fairnessIn(app.answerModel.toolCallRequests[0]?.prompt);

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when Sam worked six days last Week', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_SATURDAY });
      await draft(MONDAY_TO_SATURDAY);
    });

    it('skips only the sixth day', () => {
      expect(skippedCodesIn(body)).toEqual([`${SATURDAY} sixth_day`]);
    });

    it('tells the model to name the Shift it leaves', () => {
      expect(app.answerModel.toolCallReplies.at(-1)?.reply).toContain('leave it and name it in your reply');
    });

    it('tells the model before it drafts that Sam has at most five days', () => {
      expect(fairness()).toContain('Worked 6 days last Week: at most 5 days this Week.');
    });
  });

  describe('when Sam worked six days last Week, three of them in another Department', () => {
    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await samWorks({ weekStart: LAST_WEEK, days: [0, 1, 2] });
      await samWorks({ weekStart: LAST_WEEK, days: [3, 4, 5], departmentId: bar.id, role: 'Bartender' });
      await draft(MONDAY_TO_SATURDAY);
    });

    it('counts them and skips the sixth day', () => {
      expect(skippedCodesIn(body)).toEqual([`${SATURDAY} sixth_day`]);
    });
  });

  describe('when Sam already has six days in the Week after', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: WEEK_AFTER, days: MONDAY_TO_SATURDAY });
      await draft(MONDAY_TO_SATURDAY);
    });

    it('skips the sixth day this Week', () => {
      expect(skippedCodesIn(body)).toEqual([`${SATURDAY} sixth_day`]);
    });

    it('tells the model why', () => {
      expect(fairness()).toContain('Already has 6 days next Week: at most 5 days this Week.');
    });
  });

  describe('when Sam worked five days last Week', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_FRIDAY });
      await draft(MONDAY_TO_SATURDAY);
    });

    it("adds the sixth day's Shift", () => {
      expect(shiftStartsIn(body)).toContain(`${SATURDAY}T12:00:00.000Z`);
    });

    it('asks the model to name Sam for the sixth day', () => {
      expect(app.answerModel.toolCallReplies.at(-1)?.reply).toContain('day 6 for them this Week: name them');
    });

    it('says nothing of a sixth day for the fifth', () => {
      expect(app.answerModel.toolCallReplies.at(-2)?.reply).not.toContain('name them');
    });
  });

  describe('when Sam has asked for cover on one of the four days already on this Week', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: NEXT_WEEK, days: [0, 1, 2, 3] });
      const asked = new Date('2026-01-07T09:00:00.000Z');
      await app.db.shift.updateMany({
        where: { startsAt: new Date(`${NEXT_WEEK}T08:00:00.000Z`) },
        data: { coverAskedAt: asked, respondedAt: asked },
      });
      await draft([4, 5]);
    });

    it('does not call the fifth day that Sam will work a sixth', () => {
      expect(app.answerModel.toolCallReplies.at(-1)?.reply).not.toContain('name them');
    });
  });

  describe('when Sam worked six days last Week and the Owner adds a sixth day by hand', () => {
    let status: number;

    beforeEach(async () => {
      await samWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_SATURDAY });
      await samWorks({ weekStart: NEXT_WEEK, days: MONDAY_TO_FRIDAY });
      const response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: `${SATURDAY}T12:00:00.000Z`, endsAt: `${SATURDAY}T18:00:00.000Z` },
      });
      status = response.status;
    });

    it('responds with 201', () => {
      expect(status).toBe(201);
    });
  });

  describe('when Sam worked Monday to Saturday last Week', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_SATURDAY });
      await draft([]);
    });

    it('owes Sam a day off for the sixth', () => {
      expect(fairness()).toContain('Owed a day off for a sixth day worked: give them 4 days this Week rather than 5');
    });
  });

  describe.each([
    { when: "the Week after isn't built yet", lastWeek: [] },
    { when: 'the Week after is a half-built Draft', lastWeek: [0] },
  ])('when Sam worked six days and $when', ({ lastWeek }) => {
    beforeEach(async () => {
      await samWorkedPublished({ weekStart: TWO_WEEKS_AGO, days: MONDAY_TO_SATURDAY });
      if (lastWeek.length > 0) {
        await samWorks({ weekStart: LAST_WEEK, days: lastWeek });
      }
      await draft([]);
    });

    it('still owes Sam the day off', () => {
      expect(fairness()).toContain('Owed a day off for a sixth day worked');
    });
  });

  describe('when Sam worked six days and then four in a published Week', () => {
    beforeEach(async () => {
      await samWorkedPublished({ weekStart: THREE_WEEKS_AGO, days: MONDAY_TO_FRIDAY });
      await samWorkedPublished({ weekStart: TWO_WEEKS_AGO, days: MONDAY_TO_SATURDAY });
      await samWorkedPublished({ weekStart: LAST_WEEK, days: [0, 1, 2, 3] });
      await draft([]);
    });

    it('owes Sam no day off', () => {
      expect(fairness()).not.toContain('Owed a day off');
    });
  });

  describe('when Sam worked six days and then three in a Week with a date off', () => {
    beforeEach(async () => {
      await samWorkedPublished({ weekStart: TWO_WEEKS_AGO, days: MONDAY_TO_SATURDAY });
      await samWorkedPublished({ weekStart: LAST_WEEK, days: [0, 1, 2] });
      const dateOff = new Date(`${addDays(LAST_WEEK, 4)}T00:00:00Z`);
      await app.db.unavailableDate.create({ data: { staffMemberId: sam.id, firstDate: dateOff, lastDate: dateOff } });
      await draft([]);
    });

    it('still owes Sam the day off', () => {
      expect(fairness()).toContain('Owed a day off for a sixth day worked');
    });
  });

  describe.each([
    { when: 'last Week', threeDayWeeks: [-3, -2], sixDayWeek: -1 },
    { when: 'two Weeks ago, then three again', threeDayWeeks: [-4, -3, -1], sixDayWeek: -2 },
  ])('when Sam, who usually works three days, worked six $when', ({ threeDayWeeks, sixDayWeek }) => {
    beforeEach(async () => {
      for (const weeks of threeDayWeeks) {
        await samWorks({ weekStart: addDays(NEXT_WEEK, 7 * weeks), days: [0, 1, 2] });
      }
      await samWorks({ weekStart: addDays(NEXT_WEEK, 7 * sixDayWeek), days: MONDAY_TO_SATURDAY });
      await draft([]);
    });

    it("gives back a day out of Sam's three", () => {
      expect(fairness()).toContain('give them 2 days this Week rather than 3');
    });
  });

  describe('when Sam worked Wednesday to Sunday last Week', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: LAST_WEEK, days: [2, 3, 4, 5, 6] });
      await draft([]);
    });

    it('counts the days in a row into the Week', () => {
      expect(fairness()).toContain(
        'Has worked the last 5 days in a row up to this Week: give them a day off on or before Mon 12 Jan.',
      );
    });
  });

  describe('when Sam already works Monday to Wednesday of the Week after', () => {
    beforeEach(async () => {
      await samWorks({ weekStart: WEEK_AFTER, days: [0, 1, 2] });
      await draft([]);
    });

    it('counts the days in a row after the Week', () => {
      expect(fairness()).toContain(
        'Already works the first 3 days of next Week: give them a day off on or after Fri 16 Jan.',
      );
    });
  });
});
