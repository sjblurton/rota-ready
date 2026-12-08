import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-12-06T12:00:00.000Z';
const NEXT_WEEK = '2026-12-14';
const TUESDAY = 2;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const TOM = { name: 'Tom Okafor', role: 'Chef', email: 'tom@example.com', phone: null };
const TOMS_TUESDAY_AS_HEAD_CHEF = { staff_member: 's1', date: '2026-12-15', start: '12:00', end: 'close', role: 'Head Chef' };

interface ParsedEvent {
  event: string;
  data: { shortfalls?: unknown[] };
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

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft, checking Shift Needs', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };

  async function draft(proposals: object[]) {
    app.answerModel.callToolWith([proposals]);
    const response = await app.request('POST', `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${NEXT_WEEK}/draft`, {
      as: OWNER,
      body: {},
    });
    return eventsIn(await response.text());
  }

  function shortfallsIn(events: ParsedEvent[]) {
    return events.find(({ event }) => event === 'done')?.data.shortfalls;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue);
    kitchen = await firstDepartmentOf(app.db, venue);
    const tom = await createActiveStaffMember(app.db, venue, TOM);
    const chef = await app.db.role.findFirstOrThrow({ where: { venueId: venue.id, name: 'Chef' } });
    const headChef = await createRole(app.db, venue, 'Head Chef', { department: kitchen });
    await app.request('PUT', `/api/venues/${venue.id}/staff-members/${tom.id}/roles`, {
      as: OWNER,
      body: { roleIds: [chef.id, headChef.id], usualRoleId: chef.id },
    });
    await app.request('PUT', `/api/venues/${venue.id}/departments/${kitchen.id}/opening-hours`, {
      as: OWNER,
      body: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '22:00' }] },
    });
    const shiftNeedsPath = `/api/venues/${venue.id}/departments/${kitchen.id}/shift-needs`;
    await app.request('POST', shiftNeedsPath, {
      as: OWNER,
      body: { weekday: TUESDAY, roleId: headChef.id, startTime: null, endTime: null, headcount: 1 },
    });
    await app.request('POST', shiftNeedsPath, {
      as: OWNER,
      body: { weekday: TUESDAY, roleId: chef.id, startTime: '12:00', endTime: '22:00', headcount: 2 },
    });
  });

  afterEach(() => app.close());

  describe('when the AI adds no Shifts', () => {
    let events: ParsedEvent[];

    beforeEach(async () => {
      events = await draft([]);
    });

    it('reports both Shift Needs short in done, by date, Role and time', () => {
      expect(shortfallsIn(events)).toEqual([
        {
          date: '2026-12-15',
          role: 'Head Chef',
          startsAt: '2026-12-15T12:00:00.000Z',
          endsAt: '2026-12-15T23:00:00.000Z',
          untilClose: true,
          short: 1,
        },
        {
          date: '2026-12-15',
          role: 'Chef',
          startsAt: '2026-12-15T12:00:00.000Z',
          endsAt: '2026-12-15T22:00:00.000Z',
          untilClose: false,
          short: 2,
        },
      ]);
    });

    it('lists Tom with both the Roles he can work', () => {
      expect(app.answerModel.toolCallRequests.at(-1)?.prompt).toContain('- s1: Tom Okafor; can work: Chef, Head Chef; usual Role: Chef');
    });
  });

  describe('when the AI gives Tom, whose usual Role is Chef, Tuesday as Head Chef', () => {
    let events: ParsedEvent[];

    beforeEach(async () => {
      events = await draft([TOMS_TUESDAY_AS_HEAD_CHEF]);
    });

    it('counts his Shift towards the Head Chef Shift Need, leaving only Chef short', () => {
      expect(shortfallsIn(events)).toEqual([
        {
          date: '2026-12-15',
          role: 'Chef',
          startsAt: '2026-12-15T12:00:00.000Z',
          endsAt: '2026-12-15T22:00:00.000Z',
          untilClose: false,
          short: 2,
        },
      ]);
    });
  });
});
