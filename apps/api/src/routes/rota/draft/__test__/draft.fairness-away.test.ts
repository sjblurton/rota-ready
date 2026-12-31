import { addDays } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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
const WEEK_BEFORE_LAST = '2025-12-29';
const LAST_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';
const JOHN = { name: 'John Smith', role: 'Chef', email: 'john@example.com', phone: null };
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

describe('what Draft with AI is told about days away', () => {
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

  describe('when John was Unavailable for all of last Week', () => {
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
      await app.db.unavailableDate.create({
        data: {
          staffMemberId: john.id,
          firstDate: new Date('2026-01-05T00:00:00Z'),
          lastDate: new Date('2026-01-11T00:00:00Z'),
        },
      });
      fairness = await fairnessBlock();
    });

    it('asks for no extra hours to make up for it', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe('when John is Unavailable for half of the Week being drafted', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await app.db.unavailableDate.create({
        data: {
          staffMemberId: john.id,
          firstDate: new Date('2026-01-12T00:00:00Z'),
          lastDate: new Date('2026-01-14T00:00:00Z'),
        },
      });
      fairness = await fairnessBlock();
    });

    it('lowers the hours to aim for', () => {
      expect(fairness).toBe('- s1: Unavailable on dates this Week: aim for about 32 h.');
    });
  });
});
