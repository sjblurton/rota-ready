import { addDays } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { RotaStatus } from '#src/generated/prisma/client.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const PAST_WEEKS = ['2025-12-22', '2025-12-29', '2026-01-05'];
const SAM = { name: 'Sam Smith', role: 'Chef', email: 'sam@example.com', phone: null };
const KIM = { name: 'Kim Patel', role: 'Chef', email: 'kim@example.com', phone: null };
const TUESDAY = 1;
const SATURDAY = 5;

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

describe('what Draft with AI is told about sharing Saturdays and Late Shifts', () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;
  let rotas: Awaited<ReturnType<typeof createRotaFor>>[];

  type WorksEveryWeekArguments = { staffMemberId: string; day: number; from: string; to: string };

  async function worksEveryWeek({ staffMemberId, day, from, to }: WorksEveryWeekArguments) {
    for (const [index, rota] of rotas.entries()) {
      const date = addDays(PAST_WEEKS[index] ?? '', day);
      await createShift(app.db, {
        rota,
        staffMemberId,
        startsAt: `${date}T${from}:00.000Z`,
        endsAt: `${date}T${to}:00.000Z`,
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
    rotas = [];
    for (const weekStart of PAST_WEEKS) {
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
      await app.db.rota.update({ where: { id: rota.id }, data: { status: RotaStatus.published } });
      rotas.push(rota);
    }
  });

  afterEach(() => app.close());

  describe('when Kim has worked every recent Saturday and Sam none', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      await worksEveryWeek({ staffMemberId: kim.id, day: SATURDAY, from: '09:00', to: '15:00' });
      await worksEveryWeek({ staffMemberId: sam.id, day: TUESDAY, from: '09:00', to: '15:00' });
      fairness = await fairnessBlock();
    });

    it('says to leave Kim off this Saturday', () => {
      expect(fairness).toContain(
        '- s1: Worked 3 of the last 3 Saturdays, more than their share: leave them off this Saturday where somebody else can do it.',
      );
    });

    it('asks for another Shift in its place', () => {
      expect(fairness).toContain(
        'leave them off this Saturday where somebody else can do it. Swap it for another Shift, so they keep as many as past Weeks would give them.',
      );
    });

    it('says Sam is due it', () => {
      expect(fairness).toContain('- s2: Worked 0 of the last 3 Saturdays, less than their share: due this Saturday.');
    });
  });

  describe('when Kim, owed a day off, has worked every recent Saturday', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      await app.db.staffMember.update({ where: { id: kim.id }, data: { targetMinutes: 8 * 60 } });
      await app.db.staffMember.update({ where: { id: sam.id }, data: { targetMinutes: 8 * 60 } });
      await worksEveryWeek({ staffMemberId: kim.id, day: SATURDAY, from: '08:00', to: '20:00' });
      await worksEveryWeek({ staffMemberId: sam.id, day: TUESDAY, from: '09:00', to: '15:00' });
      fairness = await fairnessBlock();
    });

    it('asks for no Shift in place of the Saturday', () => {
      expect(fairness).toContain('leave them off this Saturday where somebody else can do it.\n');
    });
  });

  describe('when Kim has a note saying they always work Saturdays', () => {
    let prompt: string | undefined;

    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      await app.db.staffMember.update({ where: { id: kim.id }, data: { note: 'Always works Saturdays.' } });
      await worksEveryWeek({ staffMemberId: kim.id, day: SATURDAY, from: '09:00', to: '15:00' });
      await worksEveryWeek({ staffMemberId: sam.id, day: TUESDAY, from: '09:00', to: '15:00' });
      await fairnessBlock();
      prompt = app.answerModel.toolCallRequests[0]?.prompt;
    });

    it('sends the note', () => {
      expect(prompt).toContain('<staff_notes>\n- s1: Always works Saturdays.');
    });

    it('says the note wins over Kim’s share', () => {
      expect(prompt).toContain('where it says they work these, it wins and they keep them.');
    });
  });

  describe('when Kim has finished at closing time every recent Week and Sam never has', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      const kim = await createActiveStaffMember(app.db, venue.id, KIM);
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const { id: departmentId } = await app.db.department.findFirstOrThrow({ where: { venueId: venue.id } });
      await app.db.openingPeriod.create({
        data: {
          venueId: venue.id,
          departmentId,
          weekday: TUESDAY + 1,
          opensAt: new Date('1970-01-01T12:00:00.000Z'),
          closesAt: new Date('1970-01-01T23:00:00.000Z'),
        },
      });
      await worksEveryWeek({ staffMemberId: kim.id, day: TUESDAY, from: '17:00', to: '23:00' });
      await worksEveryWeek({ staffMemberId: sam.id, day: TUESDAY, from: '09:00', to: '15:00' });
      fairness = await fairnessBlock();
    });

    it('says to give some of Kim’s Late Shifts away', () => {
      expect(fairness).toContain(
        '- s1: Worked 3 Late Shifts in the last 3 Weeks, where a fair share is about 2: give one of theirs this Week to somebody due one.',
      );
    });

    it('says Sam is due one', () => {
      expect(fairness).toContain(
        '- s2: Worked 0 Late Shifts in the last 3 Weeks, where a fair share is about 2: due one that somebody over their share would otherwise work.',
      );
    });
  });
});
