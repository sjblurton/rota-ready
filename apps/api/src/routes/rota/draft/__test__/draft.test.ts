import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createDepartment,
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

function eventsIn(body: string): ParsedEvent[] {
  return body
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: '))
    .map((frame) => {
      const [, event = '', data = ''] = /^event: (.*)\ndata: (.*)$/.exec(frame) ?? [];
      return { event, data: JSON.parse(data) as ParsedEvent['data'] };
    });
}

function shapeOf(events: ParsedEvent[]) {
  return events.map(({ event, data }) =>
    event === 'shift' ? `shift ${data.startsAt ?? ''}` : `${event} ${data.code ?? ''}`.trim(),
  );
}

async function readUntil(response: Response, text: string) {
  if (!response.body) {
    throw new Error('The response has no body');
  }
  const reader: ReadableStreamDefaultReader<Uint8Array> = response.body.getReader();
  const decoder = new TextDecoder();
  let received = '';
  while (!received.includes(text)) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    received += decoder.decode(value, { stream: true });
  }
  return received;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let path: string;
  let sam: { id: string };

  async function shiftsOfNextWeek() {
    const rota = await app.request('GET', `${path}/rotas/${NEXT_WEEK}`, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { startsAt: string }[] };
    return shifts.map(({ startsAt }) => startsAt);
  }

  function draftRun() {
    return app.db.draftRun.findFirstOrThrow();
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
    const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: bar.id }),
      staffMemberId: sam.id,
      ...SAMS_WEDNESDAY_AT_THE_BAR,
    });
  });

  afterEach(() => app.close());

  describe('when the Venue has only one Department', () => {
    beforeEach(async () => {
      await app.db.department.updateMany({
        where: { venueId: venue.id, name: 'Bar' },
        data: { archivedAt: new Date('2026-01-01T00:00:00Z') },
      });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it("gives the model the Venue's name in place of the Department's", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('Venue: The Crown\nDepartment: The Crown\n');
    });
  });

  describe("when the model proposes a good Shift, one that overlaps a Bar Shift, an unknown key and another Department's Role", () => {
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
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, {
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

    it('streams the saved Shift, a skipped event for each of the other three, then done', () => {
      expect(shapeOf(eventsIn(body))).toEqual([
        'shift 2026-01-13T09:00:00.000Z',
        'skipped',
        'skipped',
        'skipped',
        'done',
      ]);
    });

    it("streams the Shift in the Rota API's shape, marked as drafted by AI", () => {
      expect(eventsIn(body)[0]?.data).toMatchObject({
        staffMemberId: sam.id,
        startsAt: '2026-01-13T09:00:00.000Z',
        endsAt: '2026-01-13T17:00:00.000Z',
        untilClose: false,
        role: 'Chef',
        started: false,
        changed: false,
        drafted: true,
      });
    });

    it('saves only the good Shift on the Kitchen Rota', async () => {
      expect(await shiftsOfNextWeek()).toEqual(['2026-01-13T09:00:00.000Z']);
    });

    it('tells the model which Shifts were added and why the rest were not', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: true, reply: 'Added.' },
        { accepted: false, reply: 's1 already has a Shift at that time, in the Bar Department.' },
        { accepted: false, reply: 's9 is not a Staff Member in <staff>.' },
        { accepted: false, reply: '"Bartender" is not one of this Department\'s Roles.' },
      ]);
    });

    it('records the draft run as done, with 1 Shift added and 3 skipped', async () => {
      expect(await draftRun()).toMatchObject({
        shiftsAdded: 1,
        shiftsSkipped: 3,
        outcome: 'done',
        userId: OWNER.id,
        weekStart: new Date(`${NEXT_WEEK}T00:00:00.000Z`),
      });
    });

    it('records the model and the tokens the draft used', async () => {
      expect(await draftRun()).toMatchObject({
        model: 'scripted-draft-model',
        inputTokens: 1200,
        outputTokens: 300,
        cacheReadTokens: 800,
        cacheWriteTokens: 400,
      });
    });

    it('gives the model the trimmed instructions in their own block', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        '<instructions>\nSam is off on Thursday.\n</instructions>',
      );
    });

    it("gives the model Sam's Bar Shift as one in another Department", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        'This Week:\n- Wed 14 Jan (2026-01-14), 12:00–18:00: s1, Bartender, Bar Department',
      );
    });

    it('names the Department by its own name, as the Venue has two', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('Venue: The Crown\nDepartment: Kitchen\n');
    });

    it('gives the model no email address, phone number or ID', () => {
      const prompt = app.answerModel.toolCallRequests[0]?.prompt ?? '';
      expect([SAM.email, SAM.phone, venue.id, sam.id].filter((secret) => prompt.includes(secret))).toEqual([]);
    });
  });

  describe('when the model proposes a Shift that has already started', () => {
    beforeEach(async () => {
      app.setClock('2026-01-13T10:00:00.000Z');
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, date: '2026-01-13' }]]);
      response = await app.request('POST', `${path}/rotas/2026-01-19/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('is not a Shift of the Week it is drafting', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Shift does not start in this Week.' },
      ]);
    });
  });

  describe('when the model proposes a Shift that ends at close, on a day with no close time', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, end: 'close' }]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('saves nothing and says there is no close time', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Department has no close time after that start.' },
      ]);
    });
  });

  describe('when the model proposes a half-made Shift', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ staff_member: 's1', date: '2026-01-13', start: '09:00' }]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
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
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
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
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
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
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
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

    it('logs the cause', () => {
      expect(app.logs()).toContain('The model stream broke');
    });
  });

  describe('when the Owner disconnects after the first Shift', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]], 'wait-for-abort');
      const disconnect = new AbortController();
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, {
        as: OWNER,
        body: {},
        signal: disconnect.signal,
      });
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
