import { departmentAccessLevel, rotaStatus } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRotaFor,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEW_YEARS_EVE_WEEK = '2026-12-28';
const GOOD_FRIDAY_WEEK = '2027-03-22';
const SAM = { name: 'Sam Smith', role: 'Chef', email: 'sam@example.com', phone: null };
const KIM = { name: 'Kim Patel', role: 'Chef', email: 'kim@example.com', phone: null };

const BANK_HOLIDAYS = {
  events: [
    { title: 'New Year’s Day', date: '2026-01-01' },
    { title: 'St Patrick’s Day', date: '2026-03-17' },
    { title: 'Good Friday', date: '2026-04-03' },
    { title: 'Good Friday', date: '2027-03-26' },
  ],
};

const fairnessIn = (prompt = '') => /<fairness>\n([\s\S]*?)\n<\/fairness>/.exec(prompt)?.[1];

describe('what Draft with AI is told about who worked a big day last time', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let sam: { id: string };
  let kim: { id: string };

  type SamWorkedArguments = { weekStart: string; date: string };

  async function samWorked({ weekStart, date }: SamWorkedArguments) {
    const rota = await createRotaFor(app.db, { venueId, weekStart });
    await app.db.rota.update({ where: { id: rota.id }, data: { status: rotaStatus.published } });
    await createShift(app.db, {
      rota,
      staffMemberId: sam.id,
      startsAt: `${date}T12:00:00.000Z`,
      endsAt: `${date}T18:00:00.000Z`,
    });
  }

  type DraftArguments = { weekStart: string; as?: typeof OWNER; instructions?: string };

  async function draft({ weekStart, as = OWNER, instructions }: DraftArguments) {
    app.answerModel.callToolWith([[]]);
    const path = `/api/venues/${venueId}/departments/${kitchen.id}/rotas/${weekStart}/draft`;
    await (await app.request('POST', path, { as, body: { instructions } })).text();
    return app.answerModel.toolCallRequests[0];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-12-22T12:00:00.000Z');
    const division = { division: 'england-and-wales', ...BANK_HOLIDAYS };
    app.govUk.answerWith({ 'england-and-wales': division, scotland: division, 'northern-ireland': division });
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    venueId = venue.id;
    await moveVenueToPreview(app.db, venueId);
    kitchen = await firstDepartmentOf(app.db, venueId);
    sam = await createActiveStaffMember(app.db, venueId, SAM);
    kim = await createActiveStaffMember(app.db, venueId, KIM);
    await createShiftNeed(app.db, { venueId, roleName: 'Chef' });
  });

  afterEach(() => app.close());

  describe("when Sam worked last New Year's Eve and Kim didn't", () => {
    let prompt: string | undefined;
    let system: string | undefined;

    beforeEach(async () => {
      await samWorked({ weekStart: '2025-12-29', date: '2025-12-31' });
      const rota = await app.db.rota.findFirstOrThrow({ where: { venueId } });
      await createShift(app.db, {
        rota,
        staffMemberId: kim.id,
        startsAt: '2025-12-30T12:00:00.000Z',
        endsAt: '2025-12-30T18:00:00.000Z',
      });
      const sent = await draft({ weekStart: NEW_YEARS_EVE_WEEK, instructions: "Sam wants to work New Year's Eve" });
      prompt = sent?.prompt;
      system = sent?.system;
    });

    it('says to ask Sam last', () => {
      expect(fairnessIn(prompt)).toContain(
        "- s2: Worked New Year's Eve last time (Wed, 31 Dec 2025): ask them last for Thu 31 Dec.",
      );
    });

    it('says nothing of Kim, who was on that Week and not on the day', () => {
      expect(fairnessIn(prompt)).not.toContain('s1:');
    });

    it("sends the Owner's instruction that Sam wants it", () => {
      expect(prompt).toContain("<instructions>\nSam wants to work New Year's Eve\n</instructions>");
    });

    it('says that instructions and notes win over taking turns', () => {
      expect(system).toContain('Where <staff_notes> or <instructions> say they want that day, they keep it.');
    });

    it('says that Shift Needs come before taking turns', () => {
      expect(system).toContain('Shift Needs come before taking turns.');
    });
  });

  describe('when Sam worked Good Friday last year, on a different date', () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await samWorked({ weekStart: '2026-03-30', date: '2026-04-03' });
      fairness = fairnessIn((await draft({ weekStart: GOOD_FRIDAY_WEEK }))?.prompt);
    });

    it('says to ask Sam last for this Good Friday', () => {
      expect(fairness).toBe('- s2: Worked Good Friday last time (Fri, 3 Apr 2026): ask them last for Fri 26 Mar.');
    });
  });

  describe("when there is no record of last New Year's Eve", () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      fairness = fairnessIn((await draft({ weekStart: NEW_YEARS_EVE_WEEK }))?.prompt);
    });

    it('says nothing about the day', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe("when the Department is closed this New Year's Eve", () => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await samWorked({ weekStart: '2025-12-29', date: '2025-12-31' });
      await app.db.specialDay.create({
        data: {
          venueId,
          date: new Date('2026-12-31'),
          departments: { create: { departmentId: kitchen.id, usualHours: false } },
        },
      });
      fairness = fairnessIn((await draft({ weekStart: NEW_YEARS_EVE_WEEK }))?.prompt);
    });

    it('says nothing about the day', () => {
      expect(fairness).toBe('(none)');
    });
  });

  describe.each([
    {
      situation: 'can see every Department',
      outcome: 'sends who worked the day',
      barLevel: departmentAccessLevel.view,
      told: "- s2: Worked New Year's Eve last time (Wed, 31 Dec 2025): ask them last for Thu 31 Dec.",
    },
    {
      situation: 'has no access to the Bar',
      outcome: 'sends nothing about who worked the day',
      barLevel: null,
      told: '(none)',
    },
  ])('when a Manager who $situation drafts', ({ outcome, barLevel, told }) => {
    let fairness: string | undefined;

    beforeEach(async () => {
      await samWorked({ weekStart: '2025-12-29', date: '2025-12-31' });
      const bar = await createDepartment(app.db, { venueId, name: 'Bar' });
      await createUser(app.db, MANAGER);
      await createManagerFor(app.db, { userId: MANAGER.id, venueId });
      await giveDepartmentAccess(app.db, {
        userId: MANAGER.id,
        departmentId: kitchen.id,
        level: departmentAccessLevel.edit,
      });
      if (barLevel) {
        await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: bar.id, level: barLevel });
      }
      fairness = fairnessIn((await draft({ weekStart: NEW_YEARS_EVE_WEEK, as: MANAGER }))?.prompt);
    });

    it(outcome, () => {
      expect(fairness).toBe(told);
    });
  });
});
