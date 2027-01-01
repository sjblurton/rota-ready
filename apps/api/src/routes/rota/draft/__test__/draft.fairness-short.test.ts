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
const DEPARTED_AT = '2026-01-07T00:00:00Z';

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

describe('what Draft with AI is told about being short of hours', () => {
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
    status?: RotaStatus;
  };

  async function johnWorks({ weekStart, days, hours, departmentId, role, status }: JohnWorksArguments) {
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart, departmentId });
    await app.db.rota.update({ where: { id: rota.id }, data: { status: status ?? RotaStatus.published } });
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

  describe('when John was short of hours last Week', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: [0, 1, 2, 3], hours: 10 });
      await johnWorks({ weekStart: LAST_WEEK, days: [0, 1, 2, 3], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('says how far short John is', () => {
      expect(fairness).toContain('- s1: about 8 h short.');
    });

    it('says there is room for one more Shift', () => {
      expect(fairness).toContain('Room for one more Shift');
    });

    it('says how many hours to aim for', () => {
      expect(fairness).toContain('aim for about 48 h this Week.');
    });
  });

  describe('when John has one Shift so far in a Draft Week', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: MONDAY_TO_FRIDAY, hours: 8 });
      await johnWorks({ weekStart: LAST_WEEK, days: [0], hours: 8, status: RotaStatus.draft });
      fairness = await fairnessBlock();
    });

    it('does not count John as short', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe('when John also works in the Bar, whose Rota last Week is still a Draft', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: john.id, roleId: bartender.id } });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: MONDAY_TO_FRIDAY, hours: 8 });
      await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK, departmentId: bar.id });
      await johnWorks({ weekStart: LAST_WEEK, days: [0, 1, 2, 3], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('does not count John as short', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe('when the only Shifts last Week were those of somebody who has since left', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: MONDAY_TO_FRIDAY, hours: 8 });
      const sue = await createActiveStaffMember(app.db, venue.id, {
        name: 'Sue Ray',
        role: 'Chef',
        email: null,
        phone: null,
      });
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
      await createShift(app.db, {
        rota,
        staffMemberId: sue.id,
        startsAt: '2026-01-06T09:00:00.000Z',
        endsAt: '2026-01-06T17:00:00.000Z',
      });
      await app.db.rota.update({ where: { id: rota.id }, data: { status: RotaStatus.published } });
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: john.id } });
      await app.db.staffMember.update({ where: { id: sue.id }, data: { archivedAt: new Date(DEPARTED_AT) } });
      fairness = await fairnessBlock();
    });

    it('still counts that Week', () => {
      expect(fairness).toContain('- s1: about 40 h short.');
    });
  });

  describe('when the Bar, where John usually works too, has no Rota for last Week yet', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: john.id, roleId: bartender.id } });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: [0, 1, 2], hours: 8 });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: [3, 4], hours: 8, departmentId: bar.id, role: 'Bartender' });
      await johnWorks({ weekStart: LAST_WEEK, days: [0, 1, 2], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('does not count John as short', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe.each([
    { lastBarShift: 'eight Weeks ago', weekStart: '2025-11-17', expected: '(none)' },
    {
      lastBarShift: 'nine Weeks ago',
      weekStart: '2025-11-10',
      expected: 'Hours and days are across all their Departments.',
    },
  ])('when John, who has a Bar Role, last worked there $lastBarShift', ({ weekStart, expected }) => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: john.id, roleId: bartender.id } });
      await johnWorks({ weekStart, days: [0], hours: 8, departmentId: bar.id, role: 'Bartender' });
      await johnWorks({ weekStart: LAST_WEEK, days: [0, 1, 2], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('counts the Bar as usual only if that was lately', () => {
      expect(fairness).toContain(expected);
    });
  });

  describe('when John started on a Thursday last Week', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: LAST_WEEK, days: [3, 4], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('does not count John as short', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe('when John was off the Rota for the last three Weeks', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await johnWorks({ weekStart: '2025-12-15', days: MONDAY_TO_FRIDAY, hours: 8 });
      const sue = await createActiveStaffMember(app.db, venue.id, {
        name: 'Sue Ray',
        role: 'Chef',
        email: null,
        phone: null,
      });
      for (const weekStart of [THREE_WEEKS_AGO, WEEK_BEFORE_LAST, LAST_WEEK]) {
        const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
        await app.db.rota.update({ where: { id: rota.id }, data: { status: RotaStatus.published } });
        await createShift(app.db, {
          rota,
          staffMemberId: sue.id,
          startsAt: `${weekStart}T09:00:00.000Z`,
          endsAt: `${weekStart}T17:00:00.000Z`,
        });
      }
      fairness = await fairnessBlock();
    });

    it('does not count John as short for them', () => {
      expect(fairness).not.toContain('- s1:');
    });
  });

  describe('when John, short in the Kitchen for six Weeks, then does one Shift in a new Bar', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const weeks = ['2025-12-01', '2025-12-08', '2025-12-15', THREE_WEEKS_AGO, WEEK_BEFORE_LAST, LAST_WEEK];
      for (const weekStart of weeks) {
        await johnWorks({ weekStart, days: [0, 1, 2, 3], hours: 8 });
      }
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: john.id, roleId: bartender.id } });
      await johnWorks({ weekStart: LAST_WEEK, days: [4], hours: 4, departmentId: bar.id, role: 'Bartender' });
      fairness = await fairnessBlock();
    });

    it('still counts the Weeks before the Bar', () => {
      expect(fairness).toContain('- s1: about 34 h 30 min short.');
    });
  });

  describe('when John was on the Rota for Weeks before their first Shift', () => {
    beforeEach(async () => {
      const sue = await createActiveStaffMember(app.db, venue.id, {
        name: 'Sue Ray',
        role: 'Chef',
        email: null,
        phone: null,
      });
      for (const weekStart of [THREE_WEEKS_AGO, WEEK_BEFORE_LAST]) {
        const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
        await app.db.rota.update({ where: { id: rota.id }, data: { status: RotaStatus.published } });
        await createShift(app.db, {
          rota,
          staffMemberId: sue.id,
          startsAt: `${weekStart}T09:00:00.000Z`,
          endsAt: `${weekStart}T17:00:00.000Z`,
        });
        await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: john.id } });
      }
    });

    describe('when John then started on a Thursday', () => {
      let fairness: string | undefined;

      beforeEach(async () => {
        await johnWorks({ weekStart: LAST_WEEK, days: [3, 4], hours: 8 });
        fairness = await fairnessBlock();
      });

      it('does not count John as short', () => {
        expect(fairness).not.toContain('- s1:');
      });
    });

    describe('when John has had no Shift yet', () => {
      let fairness: string | undefined;

      beforeEach(async () => {
        fairness = await fairnessBlock();
      });

      it('does not count John as short', () => {
        expect(fairness).not.toContain('- s1:');
      });
    });
  });

  describe('when John, short of hours, has a Maximum of 40 h 15 min', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await app.db.staffMember.update({ where: { id: john.id }, data: { maximumMinutes: 40 * 60 + 15 } });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: [0, 1, 2, 3], hours: 10 });
      await johnWorks({ weekStart: LAST_WEEK, days: [0, 1, 2, 3], hours: 8 });
      fairness = await fairnessBlock();
    });

    it('never rounds the aim above the Maximum', () => {
      expect(fairness).toContain('aim for about 40 h this Week.');
    });
  });

  describe('when the Kitchen has no Rota for any recent Week', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await johnWorks({ weekStart: WEEK_BEFORE_LAST, days: [0], hours: 8, departmentId: bar.id, role: 'Bartender' });
      await johnWorks({ weekStart: LAST_WEEK, days: [0], hours: 8, departmentId: bar.id, role: 'Bartender' });
      fairness = await fairnessBlock();
    });

    it('counts nobody as short', () => {
      expect(fairness).toBe('(none)');
    });
  });
});
