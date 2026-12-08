import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY_10_TO_2 = { staff_member: 's1', date: '2026-01-14', start: '10:00', end: '14:00', role: 'Chef' };
const FRIDAY_12_TO_8 = { staff_member: 's1', date: '2026-01-16', start: '12:00', end: '20:00', role: 'Chef' };

interface ShiftOfRota {
  id: string;
  startsAt: string;
  endsAt: string;
  roleId: string;
  staffMemberId: string;
  drafted: boolean;
}

function weekPath(venue: { id: string }) {
  return `/api/venues/${venue.id}/rotas/${NEXT_WEEK}`;
}

describe('Revise the draft', () => {
  let app: TestApp;
  let venue: { id: string };

  async function shiftsOfNextWeek() {
    const response = await app.request('GET', weekPath(venue), { as: OWNER });
    const { shifts } = (await response.json()) as { shifts: ShiftOfRota[] };
    return shifts;
  }

  async function draft(body: { instructions?: string; revise?: boolean }) {
    const response = await app.request('POST', `${weekPath(venue)}/draft`, { as: OWNER, body });
    await response.text();
  }

  async function instructionsOfNextWeek() {
    const response = await app.request('GET', `${weekPath(venue)}/draft/instructions`, { as: OWNER });
    return (await response.json()) as { id: string; text: string }[];
  }

  async function editShift(shift: ShiftOfRota, endsAt: string) {
    return app.request('PATCH', `${weekPath(venue)}/shifts/${shift.id}`, {
      as: OWNER,
      body: { staffMemberId: shift.staffMemberId, startsAt: shift.startsAt, endsAt, roleId: shift.roleId, notes: null },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    await moveVenueToPreview(app.db, venue);
    await createActiveStaffMember(app.db, venue, SAM);
    app.answerModel.callToolWith([[TUESDAY_9_TO_5, WEDNESDAY_10_TO_2]]);
    await draft({ instructions: 'Sam is off on Thursday.' });
  });

  afterEach(() => app.close());

  describe('when the AI has drafted the Week', () => {
    it("marks each of the AI's Shifts as drafted", async () => {
      expect((await shiftsOfNextWeek()).map(({ startsAt, drafted }) => [startsAt, drafted])).toEqual([
        ['2026-01-13T09:00:00.000Z', true],
        ['2026-01-14T10:00:00.000Z', true],
      ]);
    });

    it('keeps the instruction for the Week', async () => {
      expect((await instructionsOfNextWeek()).map(({ text }) => text)).toEqual(['Sam is off on Thursday.']);
    });
  });

  describe('when the Owner edits one of the AI\'s Shifts', () => {
    let response: Response;

    beforeEach(async () => {
      const [tuesday] = await shiftsOfNextWeek();
      if (!tuesday) throw new Error('No Shift was drafted');
      response = await editShift(tuesday, '2026-01-13T16:00:00.000Z');
    });

    it('responds with the Shift as the Owner\'s', async () => {
      expect([response.status, ((await response.json()) as ShiftOfRota).drafted]).toEqual([200, false]);
    });

    it('leaves only the other Shift drafted', async () => {
      expect((await shiftsOfNextWeek()).map(({ drafted }) => drafted)).toEqual([false, true]);
    });

    describe('and then Revises with another instruction', () => {
      beforeEach(async () => {
        app.answerModel.callToolWith([[FRIDAY_12_TO_8]]);
        await draft({ instructions: 'Give Sam Friday.', revise: true });
      });

      it("keeps the Owner's Shift and replaces the AI's", async () => {
        expect((await shiftsOfNextWeek()).map(({ startsAt, endsAt, drafted }) => [startsAt, endsAt, drafted])).toEqual([
          ['2026-01-13T09:00:00.000Z', '2026-01-13T16:00:00.000Z', false],
          ['2026-01-16T12:00:00.000Z', '2026-01-16T20:00:00.000Z', true],
        ]);
      });

      it("gives the model the AI's previous draft", () => {
        expect(app.answerModel.toolCallRequests[1]?.prompt).toContain(
          '<previous_draft>\n- Wed 14 Jan (2026-01-14), 10:00–14:00: s1, Chef\n</previous_draft>',
        );
      });

      it('gives the model every instruction, oldest first, with the newest as the change to make now', () => {
        expect(app.answerModel.toolCallRequests[1]?.prompt).toContain(
          '<instructions>\n1. Sam is off on Thursday.\n2. (newest: the change to make now) Give Sam Friday.\n</instructions>',
        );
      });

      it('lists both instructions, oldest first', async () => {
        expect((await instructionsOfNextWeek()).map(({ text }) => text)).toEqual([
          'Sam is off on Thursday.',
          'Give Sam Friday.',
        ]);
      });
    });
  });

  describe('when the draft is run again without Revise, as Retry does', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[FRIDAY_12_TO_8]]);
      await draft({ instructions: 'Sam is off on Thursday.' });
    });

    it("fills around the AI's Shifts", async () => {
      expect((await shiftsOfNextWeek()).map(({ startsAt }) => startsAt)).toEqual([
        '2026-01-13T09:00:00.000Z',
        '2026-01-14T10:00:00.000Z',
        '2026-01-16T12:00:00.000Z',
      ]);
    });

    it('keeps the instruction once', async () => {
      expect((await instructionsOfNextWeek()).map(({ text }) => text)).toEqual(['Sam is off on Thursday.']);
    });
  });

  describe('when the Owner removes an instruction', () => {
    let response: Response;

    beforeEach(async () => {
      const [instruction] = await instructionsOfNextWeek();
      if (!instruction) throw new Error('No instruction was kept');
      response = await app.request('DELETE', `${weekPath(venue)}/draft/instructions/${instruction.id}`, { as: OWNER });
    });

    it('responds with 204 and lists no instructions', async () => {
      expect([response.status, await instructionsOfNextWeek()]).toEqual([204, []]);
    });
  });

  describe('when the Owner Publishes the Week', () => {
    beforeEach(async () => {
      await app.request('POST', `${weekPath(venue)}/publish`, { as: OWNER });
    });

    it('clears the instructions', async () => {
      expect(await instructionsOfNextWeek()).toEqual([]);
    });

    it('no longer marks any Shift as drafted', async () => {
      expect((await shiftsOfNextWeek()).map(({ drafted }) => drafted)).toEqual([false, false]);
    });
  });

  describe('when a member of another venue lists or removes its instructions', () => {
    let responses: Response[];

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const [instruction] = await instructionsOfNextWeek();
      if (!instruction) throw new Error('No instruction was kept');
      const departmentPath = await firstDepartmentPath(app.db, venue);
      responses = await Promise.all([
        app.request('GET', `${weekPath(venue)}/draft/instructions`, { as: OTHER_OWNER }),
        app.request('DELETE', `${weekPath(venue)}/draft/instructions/${instruction.id}`, { as: OTHER_OWNER }),
        app.request('GET', `${departmentPath}/rotas/${NEXT_WEEK}/draft/instructions`, { as: OTHER_OWNER }),
      ]);
    });

    it('responds with 404 to each', () => {
      expect(responses.map(({ status }) => status)).toEqual([404, 404, 404]);
    });

    it('keeps the instruction', async () => {
      expect(await instructionsOfNextWeek()).toHaveLength(1);
    });
  });

  describe("when a member of another venue removes this venue's instruction through their own venue", () => {
    let response: Response;

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
      const [instruction] = await instructionsOfNextWeek();
      if (!instruction) throw new Error('No instruction was kept');
      response = await app.request('DELETE', `${weekPath(otherVenue)}/draft/instructions/${instruction.id}`, {
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 and keeps the instruction', async () => {
      expect([response.status, await instructionsOfNextWeek()]).toEqual([404, [expect.anything()]]);
    });
  });
});
