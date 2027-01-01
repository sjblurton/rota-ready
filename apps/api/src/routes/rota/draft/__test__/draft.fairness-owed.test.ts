import { addDays } from '@rota-ready/shared';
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
import { RotaStatus } from '#src/generated/prisma/client.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const THREE_WEEKS_AGO = '2025-12-22';
const WEEK_BEFORE_LAST = '2025-12-29';
const LAST_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const JOHN = { name: 'John Smith', role: 'Chef', email: 'john@example.com', phone: null };
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

describe('what Draft with AI is told about time owed', () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;
  let john: { id: string };

  type JohnWorksArguments = {
    weekStart: string;
    days: number[];
    hours: number;
    departmentId?: string;
    role?: string;
  };

  async function johnWorks({ weekStart, days, hours, departmentId, role }: JohnWorksArguments) {
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart, departmentId });
    await app.db.rota.update({ where: { id: rota.id }, data: { status: RotaStatus.published } });
    for (const day of days) {
      const date = addDays(weekStart, day);
      await createShift(app.db, {
        rota,
        staffMemberId: john.id,
        startsAt: `${date}T08:00:00.000Z`,
        endsAt: `${date}T${String(8 + hours).padStart(2, '0')}:00:00.000Z`,
        ...(role && { role }),
      });
    }
  }

  async function fairnessBlock() {
    app.answerModel.callToolWith([[]]);
    const response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    await response.text();
    return fairnessIn(app.answerModel.toolCallRequests[0]?.prompt);
  }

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
    await createShiftNeed(app.db, { venueId: venue.id, roleName: JOHN.role });
    john = await createActiveStaffMember(app.db, venue.id, JOHN);
    await app.db.staffMember.update({ where: { id: john.id }, data: { targetMinutes: 40 * 60 } });
  });

  afterEach(() => app.close());

  describe('when John worked 50 hours last Week on a target of 40', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: THREE_WEEKS_AGO, days: MONDAY_TO_FRIDAY, hours: 8 });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: MONDAY_TO_FRIDAY, hours: 8 });
      await johnWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_FRIDAY, hours: 10 });
      fairness = await fairnessBlock();
    });

    it('says how far over John is', () => {
      expect(fairness).toContain('- s1: about 10 h over.');
    });

    it('says John is owed a full day off', () => {
      expect(fairness).toContain('Owed a full day off (8 h)');
    });

    it('says how many hours to aim for', () => {
      expect(fairness).toContain('aim for about 32 h this Week');
    });

    it('says how many days to aim for', () => {
      expect(fairness).toContain('4 days rather than the usual 5.');
    });
  });

  describe("when some of John's hours were in another Department", () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await johnWorks({ weekStart: LAST_WEEK, days: MONDAY_TO_FRIDAY, hours: 8 });
      await johnWorks({ weekStart: LAST_WEEK, days: [5], hours: 8, departmentId: bar.id, role: 'Bartender' });
      fairness = await fairnessBlock();
    });

    it('counts them in how far over John is', () => {
      expect(fairness).toContain('- s1: about 8 h over.');
    });

    it('owes John a day off for them', () => {
      expect(fairness).toContain('Owed a full day off');
    });

    it('does not say the hours cover two Departments', () => {
      expect(fairness).not.toContain('across all their Departments');
    });
  });

  describe('when John, owed a day off, works three days in the Kitchen and two in the Bar', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: john.id, roleId: bartender.id } });
      for (const weekStart of [THREE_WEEKS_AGO, WEEK_BEFORE_LAST, LAST_WEEK]) {
        await johnWorks({ weekStart, days: [0, 1, 2], hours: 10 });
        await johnWorks({ weekStart, days: [3, 4], hours: 10, departmentId: bar.id, role: 'Bartender' });
      }
      fairness = await fairnessBlock();
    });

    it('names no number of days', () => {
      expect(fairness).not.toContain('rather than the usual');
    });
  });

  describe.each([
    {
      who: 'works six 8-hour days on a target of 40',
      targetHours: 40,
      days: [0, 1, 2, 3, 4, 5],
      hours: 8,
      expected: 'aim for about 32 h this Week, 4 days rather than the usual 6.',
    },
    {
      who: 'works five 9-hour days on a target of 38',
      targetHours: 38,
      days: MONDAY_TO_FRIDAY,
      hours: 9,
      expected: 'aim for about 29 h this Week, 4 days rather than the usual 5.',
    },
    {
      who: 'works two 10-hour days on a target of 16',
      targetHours: 16,
      days: [0, 1],
      hours: 10,
      expected: 'aim for about 6 h this Week, 1 day rather than the usual 2.',
    },
  ])('when John $who', ({ targetHours, days, hours, expected }) => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await app.db.staffMember.update({ where: { id: john.id }, data: { targetMinutes: targetHours * 60 } });
      for (const weekStart of [THREE_WEEKS_AGO, WEEK_BEFORE_LAST, LAST_WEEK]) {
        await johnWorks({ weekStart, days, hours });
      }
      fairness = await fairnessBlock();
    });

    it('gives hours that match the days', () => {
      expect(fairness).toContain(expected);
    });
  });

  describe('when John is owed a day off and his Maximum Hours are 24', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await app.db.staffMember.update({ where: { id: john.id }, data: { maximumMinutes: 24 * 60 } });
      for (const weekStart of [THREE_WEEKS_AGO, WEEK_BEFORE_LAST, LAST_WEEK]) {
        await johnWorks({ weekStart, days: MONDAY_TO_FRIDAY, hours: 10 });
      }
      fairness = await fairnessBlock();
    });

    it('gives only the days those hours need', () => {
      expect(fairness).toContain('aim for about 24 h this Week, 3 days rather than the usual 5.');
    });
  });
});
