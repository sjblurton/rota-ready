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

  describe('when the Owner stops before the answer begins', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      const venueLock = await app.holdVenueLock(venue.id);
      const disconnect = new AbortController();
      const serverSawTheClose = app.nextResponseClose();
      const unanswered = app
        .request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {}, signal: disconnect.signal })
        .catch(() => undefined);
      await venueLock.waitForBlockedRequest();
      disconnect.abort();
      await unanswered;
      await serverSawTheClose;
      await venueLock.commitAfter(() => Promise.resolve());
      await expect.poll(async () => (await app.db.draftRun.findFirst())?.outcome).toBeTruthy();
    });

    it('saves no Shift', async () => {
      expect(await shiftsOfNextWeek()).toEqual([]);
    });

    it('records the draft run as stopped', async () => {
      expect((await draftRun()).outcome).toBe('stopped');
    });

    it('records the draft run as adding no Shift', async () => {
      expect((await draftRun()).shiftsAdded).toBe(0);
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
