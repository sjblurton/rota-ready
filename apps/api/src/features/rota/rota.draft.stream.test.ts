import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY_10_TO_2 = { staff_member: 's1', date: '2026-01-14', start: '10:00', end: '14:00', role: 'Chef' };
const SAMS_WEDNESDAY_AT_THE_BAR = {
  startsAt: '2026-01-14T12:00:00.000Z',
  endsAt: '2026-01-14T18:00:00.000Z',
  role: 'Bartender',
};

interface ParsedEvent {
  event: string;
  data: { startsAt?: string; code?: string };
}

function draftPath(venue: { id: string }) {
  return `/api/venues/${venue.id}/rotas/${NEXT_WEEK}/draft`;
}

function eventsIn(body: string): ParsedEvent[] {
  return body
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: '))
    .map((frame) => {
      const [, event = '', data = ''] = /^event: (.*)\ndata: (.*)$/.exec(frame) ?? [];
      return { event, data: JSON.parse(data) };
    });
}

function shapeOf(events: ParsedEvent[]) {
  return events.map(({ event, data }) => (event === 'shift' ? `shift ${data.startsAt}` : `${event} ${data.code ?? ''}`.trim()));
}

async function readUntil(response: Response, text: string) {
  if (!response.body) throw new Error('The response has no body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let received = '';
  while (!received.includes(text)) {
    const { value, done } = await reader.read();
    if (done) break;
    received += decoder.decode(value, { stream: true });
  }
  return received;
}

describe('POST /api/venues/:venueId/rotas/:weekStart/draft, while drafting', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };

  async function shiftsOfNextWeek() {
    const rota = await app.request('GET', `/api/venues/${venue.id}/rotas/${NEXT_WEEK}`, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { startsAt: string }[] };
    return shifts.map(({ startsAt }) => startsAt);
  }

  function draftRun() {
    return app.db.draftRun.findFirstOrThrow({
      select: { shiftsAdded: true, shiftsSkipped: true, outcome: true, userId: true, weekStart: true },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue);
    const bar = await createDepartment(app.db, venue, 'Bar');
    await createRole(app.db, venue, 'Bartender', { department: bar });
    sam = await createActiveStaffMember(app.db, venue, SAM);
    await createShift(app.db, await createRotaFor(app.db, venue, NEXT_WEEK, { department: bar }), sam, SAMS_WEDNESDAY_AT_THE_BAR);
  });

  afterEach(() => app.close());

  describe('when the model proposes a good Shift, one that overlaps a Bar Shift, an unknown key and another Department\'s Role', () => {
    let body: string;

    beforeEach(async () => {
      app.answerModel.callToolWith([
        [
          TUESDAY_9_TO_5,
          WEDNESDAY_10_TO_2,
          { ...TUESDAY_9_TO_5, staff_member: 's9', date: '2026-01-15' },
          { ...TUESDAY_9_TO_5, role: 'Bartender', date: '2026-01-16' },
        ],
      ]);
      response = await app.request('POST', draftPath(venue), {
        as: OWNER,
        body: { instructions: '  Sam is off on Thursday.  ' },
      });
      body = await response.text();
    });

    it('responds with 200 as an event stream', () => {
      expect([response.status, response.headers.get('content-type')]).toEqual([
        200,
        'text/event-stream; charset=utf-8',
      ]);
    });

    it('streams the saved Shift, then done', () => {
      expect(shapeOf(eventsIn(body))).toEqual(['shift 2026-01-13T09:00:00.000Z', 'done']);
    });

    it('streams the Shift in the Rota API\'s shape', () => {
      expect(eventsIn(body)[0]?.data).toMatchObject({
        staffMemberId: sam.id,
        startsAt: '2026-01-13T09:00:00.000Z',
        endsAt: '2026-01-13T17:00:00.000Z',
        untilClose: false,
        role: 'Chef',
        started: false,
        changed: false,
      });
    });

    it('saves only the good Shift on the Kitchen Rota', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-13T09:00:00.000Z']);
    });

    it('tells the model which Shifts were added and why the rest were not', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: true, reply: 'Added.' },
        { accepted: false, reply: 's1 already has a Shift at that time.' },
        { accepted: false, reply: 's9 is not a Staff Member in <staff>.' },
        { accepted: false, reply: '"Bartender" is not one of this Department\'s Roles.' },
      ]);
    });

    it('records the draft run as done, with 1 Shift added and 3 skipped', async () => {
      expect(await draftRun()).toEqual({
        shiftsAdded: 1,
        shiftsSkipped: 3,
        outcome: 'done',
        userId: OWNER.id,
        weekStart: new Date(`${NEXT_WEEK}T00:00:00.000Z`),
      });
    });

    it("gives the model Sam by key, with the Kitchen Roles he can work", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('- s1: Sam Jones; can work: Chef');
    });

    it("gives the model Sam's Bar Shift as one in another Department", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        'This Week:\n- Wed 14 Jan (2026-01-14), 12:00–18:00: s1, Bartender, Bar Department',
      );
    });

    it('gives the model the trimmed instructions', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('<instructions>\n1. (newest: the change to make now) Sam is off on Thursday.\n</instructions>');
    });

    it('gives the model no email address, phone number or ID', () => {
      const prompt = app.answerModel.toolCallRequests[0]?.prompt ?? '';
      expect([SAM.email, SAM.phone, venue.id, sam.id].filter((secret) => prompt.includes(secret))).toEqual([]);
    });
  });

  describe('when the Kitchen is closed on Mondays and for a Special Day on Tuesday, and the model proposes Shifts on both and on Thursday', () => {
    beforeEach(async () => {
      await app.request('PUT', `${await firstDepartmentPath(app.db, venue)}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '22:00' }] },
      });
      await app.request('POST', `/api/venues/${venue.id}/special-days`, {
        as: OWNER,
        body: { date: '2026-01-13', note: 'Deep clean', periods: [], repeatsEveryYear: false },
      });
      app.answerModel.callToolWith([
        [
          { ...TUESDAY_9_TO_5, date: '2026-01-12', start: '12:00', end: '18:00' },
          { ...TUESDAY_9_TO_5, start: '12:00', end: '18:00' },
          { ...TUESDAY_9_TO_5, date: '2026-01-15', start: '12:00', end: '18:00' },
        ],
      ]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('saves only the Thursday Shift', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-15T12:00:00.000Z']);
    });

    it('tells the model each closed day is closed, and why', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        {
          accepted: false,
          reply:
            'The Kitchen Department is closed on Mon 12 Jan (2026-01-12), on that day every week. Only propose Shifts on days it is open.',
        },
        {
          accepted: false,
          reply: 'The Kitchen Department is closed on Tue 13 Jan (2026-01-13), for a Special Day. Only propose Shifts on days it is open.',
        },
        { accepted: true, reply: 'Added.' },
      ]);
    });

    it('gives the model the closed days and the Opening Hours', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        [
          '- Mon 12 Jan (2026-01-12): closed, as every week on this day',
          '- Tue 13 Jan (2026-01-13): closed for a Special Day; Special Day: Deep clean',
          '- Wed 14 Jan (2026-01-14): open 12:00–22:00',
        ].join('\n'),
      );
    });
  });

  describe("when Sam's Maximum is 20 hours, he worked last Sunday and has 6 hours at the Bar, and the model proposes three Kitchen Shifts", () => {
    beforeEach(async () => {
      await app.request('PUT', `/api/venues/${venue.id}/staff-members/${sam.id}/hours`, {
        as: OWNER,
        body: { targetHours: null, maximumHours: 20 },
      });
      const lastWeek = await createPublishedRotaFor(app.db, venue, '2026-01-05');
      await createShift(app.db, lastWeek, sam, { startsAt: '2026-01-11T12:00:00.000Z', endsAt: '2026-01-11T20:00:00.000Z' });
      app.answerModel.callToolWith([
        [
          TUESDAY_9_TO_5,
          { ...TUESDAY_9_TO_5, date: '2026-01-15' },
          { ...TUESDAY_9_TO_5, date: '2026-01-16', end: '15:00' },
        ],
      ]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('saves the Shifts that keep him at or under 20 hours, counting the Bar Shift', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-13T09:00:00.000Z', '2026-01-16T09:00:00.000Z']);
    });

    it('tells the model the Thursday Shift would take him 2 hours over', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: true, reply: 'Added.' },
        {
          accepted: false,
          reply:
            's1 would work 22 hours this Week, counting their Shifts in every Department, which is 2 over their Maximum Hours of 20. Give them fewer or shorter Shifts, or give this Shift to someone else.',
        },
        { accepted: true, reply: 'Added.' },
      ]);
    });
  });

  describe('when the Kitchen has a Published Week with a Shift', () => {
    beforeEach(async () => {
      const lastWeek = await createPublishedRotaFor(app.db, venue, '2026-01-05');
      await createShift(app.db, lastWeek, sam, { startsAt: '2026-01-06T11:00:00.000Z', endsAt: '2026-01-06T19:00:00.000Z' });
      app.answerModel.callToolWith([[]]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('gives the model that Week as a past Week', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        '<past_weeks>\nWeek of Mon, 5 Jan 2026:\n- Tue 6 Jan, 11:00–19:00: s1, Chef\n</past_weeks>',
      );
    });
  });

  describe('when the model proposes a half-made Shift', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ staff_member: 's1', date: '2026-01-13', start: '09:00' }]]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('saves nothing and tells the model why', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Shift was not in the shape the tool asks for.' },
      ]);
    });
  });

  describe('when the model proposes only a Shift in a Role this Department lacks, on a Week with no Rota yet', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, role: 'Bartender' }]]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('starts no Rota for the Week', async () => {
      expect(await app.db.rota.count({ where: { department: { name: 'Kitchen' } } })).toBe(0);
    });
  });

  describe('when the model proposes Shifts over four turns', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [TUESDAY_9_TO_5],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-15' }],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-16' }],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-17' }],
      ]);
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      await response.text();
    });

    it('asks the model for at most three turns', () => {
      expect(app.answerModel.toolCallRequests[0]?.maxTurns).toBe(3);
    });

    it('saves only the Shifts of the first three turns', async () => {
      expect(await shiftsOfNextWeek()).toHaveLength(3);
    });
  });

  describe('when the model breaks after the first Shift', () => {
    let body: string;

    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]], 'fail');
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {} });
      body = await response.text();
    });

    it('streams the Shift, then an error with the draft_failed code', () => {
      expect(shapeOf(eventsIn(body))).toEqual(['shift 2026-01-13T09:00:00.000Z', 'error draft_failed']);
    });

    it('keeps the Shift', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-13T09:00:00.000Z']);
    });

    it('records the draft run as failed', async () => {
      expect((await draftRun()).outcome).toBe('failed');
    });
  });

  describe('when the Owner disconnects after the first Shift', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]], 'wait-for-abort');
      const disconnect = new AbortController();
      response = await app.request('POST', draftPath(venue), { as: OWNER, body: {}, signal: disconnect.signal });
      await readUntil(response, 'event: shift');
      disconnect.abort();
      await expect.poll(async () => (await app.db.draftRun.findFirst())?.outcome).toBe('stopped');
    });

    it('aborts the model', () => {
      expect(app.answerModel.toolCallRequests[0]?.signal.aborted).toBe(true);
    });

    it('keeps the Shift', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-13T09:00:00.000Z']);
    });

    it('records the draft run as stopped, with the Shift added', async () => {
      expect(await draftRun()).toMatchObject({ shiftsAdded: 1, outcome: 'stopped' });
    });
  });
});
