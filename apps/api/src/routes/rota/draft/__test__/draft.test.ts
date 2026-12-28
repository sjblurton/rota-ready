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

  async function draftNextWeek() {
    response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    await response.text();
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
        { accepted: true, reply: 'Added. Sam Jones: 14 h' },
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
  });

  describe('when the model adds two Shifts for Sam, who has a Maximum Hours and a Bar Shift', () => {
    const THURSDAY_UNTIL_1 = { ...TUESDAY_9_TO_5, date: '2026-01-15', end: '13:00' };

    beforeEach(async () => {
      await app.db.staffMember.update({ where: { id: sam.id }, data: { maximumMinutes: 20 * 60 } });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5, THURSDAY_UNTIL_1]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it("states Sam's new total across both Departments after each one", () => {
      expect(app.answerModel.toolCallReplies.map(({ reply }) => reply)).toEqual([
        'Added. Sam Jones: 14 h of 20 h',
        'Added. Sam Jones: 18 h of 20 h',
      ]);
    });
  });

  describe('when a Shift until close ends off the quarter hour, after a 20 minute Close-down Time', () => {
    const TUESDAY_4_TO_CLOSE = { ...TUESDAY_9_TO_5, start: '16:00', end: 'close' };

    beforeEach(async () => {
      await app.db.department.updateMany({ where: { venueId: venue.id }, data: { closeDownMinutes: 20 } });
      await app.request('PUT', `${path}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [2], periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      });
      app.answerModel.callToolWith([[TUESDAY_4_TO_CLOSE]]);
      await draftNextWeek();
      app.answerModel.callToolWith([[]]);
      await draftNextWeek();
    });

    it('states the new total in hours and minutes in the reply', () => {
      expect(app.answerModel.toolCallReplies[0]?.reply).toBe('Added. Sam Jones: 13 h 20 min');
    });

    it('states the total and its split in hours and minutes in the next prompt', () => {
      expect(app.answerModel.toolCallRequests[1]?.prompt).toContain(
        'booked this Week: 13 h 20 min (Kitchen 7 h 20 min, Bar 6 h);',
      );
    });
  });
});
