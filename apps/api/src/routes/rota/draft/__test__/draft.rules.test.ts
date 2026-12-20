import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShiftNeed,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

type ProposalArguments = { date: string; start: string; end: string; role?: string };

function proposal({ date, start, end, role = 'Chef' }: ProposalArguments) {
  return { staff_member: 's1', date, start, end, role };
}

interface SkippedData {
  staffMember: string | null;
  date: string | null;
  reasons: { code: string; minutes?: number; date?: string; department?: string }[];
}

function skippedIn(body: string) {
  return body
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: skipped'))
    .map((frame) => JSON.parse(frame.split('\ndata: ', 2)[1] ?? '{}') as SkippedData);
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft hard rules', () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;
  let bar: { id: string };
  let sam: { id: string };
  let body: string;

  async function draft() {
    const response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    body = await response.text();
  }

  async function shiftStarts() {
    const rota = await app.request('GET', `${path}/rotas/${NEXT_WEEK}`, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { startsAt: string }[] };
    return shifts.map(({ startsAt }) => startsAt);
  }

  type AddBarShiftArguments = { startsAt: string; endsAt: string };

  async function addBarShift({ startsAt, endsAt }: AddBarShiftArguments) {
    const rota =
      (await app.db.rota.findFirst({
        where: { departmentId: bar.id, weekStart: new Date(`${NEXT_WEEK}T00:00:00Z`) },
      })) ?? (await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: bar.id }));
    return createShift(app.db, { rota, staffMemberId: sam.id, startsAt, endsAt, role: 'Bartender' });
  }

  function setOpeningHours(weekdays: number[], closesAt: string) {
    return app.request('PUT', `${path}/opening-hours`, {
      as: OWNER,
      body: { weekdays, periods: [{ opensAt: '12:00', closesAt }] },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 30,
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue.id);
    path = await firstDepartmentPath(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    await createRole(app.db, { venueId: venue.id, name: 'Sous Chef' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await setOpeningHours(EVERY_DAY, '23:00');
  });

  afterEach(() => app.close());

  describe("when the model proposes a Shift that overlaps Sam's Bar Shift", () => {
    beforeEach(async () => {
      await addBarShift({ startsAt: '2026-01-14T12:00:00.000Z', endsAt: '2026-01-14T18:00:00.000Z' });
      app.answerModel.callToolWith([[proposal({ date: '2026-01-14', start: '10:00', end: '14:00' })]]);
      await draft();
    });

    it('skips it as overlapping, naming the Bar and the person', () => {
      expect(skippedIn(body)).toEqual([
        expect.objectContaining({
          staffMember: 'Sam Jones',
          reasons: [{ code: 'overlaps', department: 'Bar' }],
        }),
      ]);
    });

    it('tells the model why', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 's1 already has a Shift at that time, in the Bar Department.' },
      ]);
    });

    it('saves nothing', async () => {
      expect(await shiftStarts()).toEqual([]);
    });
  });

  describe('when the model proposes a Shift on a day Sam is Unavailable', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/unavailable-dates`, {
        as: OWNER,
        body: { firstDate: '2026-01-13' },
      });
      app.answerModel.callToolWith([[proposal({ date: '2026-01-13', start: '12:00', end: '18:00' })]]);
      await draft();
    });

    it('skips it as Unavailable, with the date', () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([[{ code: 'unavailable', date: '2026-01-13' }]]);
    });
  });

  describe('when the model proposes a Shift in the part of a day Sam is Unavailable', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/unavailable-every-week`, {
        as: OWNER,
        body: { days: 'tuesday', time: 'after', startsAt: '18:00' },
      });
      app.answerModel.callToolWith([
        [
          proposal({ date: '2026-01-13', start: '12:00', end: '17:00' }),
          proposal({ date: '2026-01-13', start: '17:00', end: '20:00' }),
        ],
      ]);
      await draft();
    });

    it('saves the Shift before it and skips the one into it', async () => {
      expect([await shiftStarts(), skippedIn(body).map(({ reasons }) => reasons[0]?.code)]).toEqual([
        ['2026-01-13T12:00:00.000Z'],
        ['unavailable'],
      ]);
    });
  });

  describe('when Sam has 12 Maximum Hours and the model proposes three 6-hour Shifts', () => {
    beforeEach(async () => {
      await app.request('PUT', `/api/venues/${venue.id}/staff-members/${sam.id}/hours`, {
        as: OWNER,
        body: { targetHours: null, maximumHours: 12 },
      });
      await addBarShift({ startsAt: '2026-01-14T12:00:00.000Z', endsAt: '2026-01-14T18:00:00.000Z' });
      app.answerModel.callToolWith([
        [
          proposal({ date: '2026-01-13', start: '12:00', end: '18:00' }),
          proposal({ date: '2026-01-15', start: '12:00', end: '18:00' }),
        ],
      ]);
      await draft();
    });

    it('saves the Shift that reaches the maximum and skips the next as 6 hours over', async () => {
      expect([await shiftStarts(), skippedIn(body).map(({ reasons }) => reasons)]).toEqual([
        ['2026-01-13T12:00:00.000Z'],
        [[{ code: 'over_maximum_hours', minutes: 360 }]],
      ]);
    });

    it('tells the model how far over, counting every Department', () => {
      expect(app.answerModel.toolCallReplies[1]?.reply).toBe(
        's1 would be 6 h over their Maximum Hours for the Week, counting their Shifts in every Department. Give them fewer or shorter Shifts, or give this Shift to someone else.',
      );
    });
  });

  describe('when Sam closed the Bar at 01:45 and the model proposes a Shift at 12:00 the same Sunday', () => {
    beforeEach(async () => {
      await addBarShift({ startsAt: '2026-01-17T18:00:00.000Z', endsAt: '2026-01-18T01:45:00.000Z' });
      app.answerModel.callToolWith([[proposal({ date: '2026-01-18', start: '12:00', end: '20:00' })]]);
      await draft();
    });

    it('skips it with the 10 h 15 min rest it leaves', () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([[{ code: 'daily_rest', minutes: 615 }]]);
    });

    it('tells the model the rest and the minimum', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 's1 would have 10 h 15 min rest between working days, and needs at least 11 hours.' },
      ]);
    });
  });

  describe('when the model proposes lunch and dinner on the same day', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [
          proposal({ date: '2026-01-13', start: '12:00', end: '15:00' }),
          proposal({ date: '2026-01-13', start: '18:00', end: '23:00' }),
        ],
      ]);
      await draft();
    });

    it('saves both as one working day', async () => {
      expect(await shiftStarts()).toEqual(['2026-01-13T12:00:00.000Z', '2026-01-13T18:00:00.000Z']);
    });
  });

  describe('when the Department is closed on a Special Day', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/special-days`, {
        as: OWNER,
        body: { date: '2026-01-15', note: 'Staff party', periods: [] },
      });
      app.answerModel.callToolWith([[proposal({ date: '2026-01-15', start: '12:00', end: '18:00' })]]);
      await draft();
    });

    it('skips a Shift that day as closed', () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([[{ code: 'venue_closed', date: '2026-01-15' }]]);
    });
  });

  describe('when the model proposes Shifts before opening and past close plus Close-down Time', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [
          proposal({ date: '2026-01-13', start: '10:00', end: '16:00' }),
          proposal({ date: '2026-01-14', start: '18:00', end: '23:45' }),
          proposal({ date: '2026-01-16', start: '18:00', end: '23:30' }),
        ],
      ]);
      await draft();
    });

    it('saves the set-up Shift and the one ending at close plus Close-down Time', async () => {
      expect(await shiftStarts()).toEqual(['2026-01-13T10:00:00.000Z', '2026-01-16T18:00:00.000Z']);
    });

    it('skips the one running 15 minutes past', () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([
        [{ code: 'venue_closed', date: '2026-01-14', minutes: 15 }],
      ]);
    });
  });

  describe("when the model proposes a Role Sam can't work", () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [proposal({ date: '2026-01-13', start: '12:00', end: '18:00', role: 'Sous Chef' })],
      ]);
      await draft();
    });

    it('skips it as a Role not worked', () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([[{ code: 'role_not_worked' }]]);
    });
  });

  describe('when a Shift breaks several rules', () => {
    beforeEach(async () => {
      await app.request('PUT', `/api/venues/${venue.id}/staff-members/${sam.id}/hours`, {
        as: OWNER,
        body: { targetHours: null, maximumHours: 3 },
      });
      await addBarShift({ startsAt: '2026-01-14T12:00:00.000Z', endsAt: '2026-01-14T18:00:00.000Z' });
      app.answerModel.callToolWith([
        [proposal({ date: '2026-01-14', start: '10:00', end: '14:00', role: 'Sous Chef' })],
      ]);
      await draft();
    });

    it('lists every rule it broke', () => {
      expect(skippedIn(body)[0]?.reasons.map(({ code }) => code)).toEqual([
        'overlaps',
        'over_maximum_hours',
        'role_not_worked',
      ]);
    });

    it('counts the skipped Shift on the draft run', async () => {
      expect(await app.db.draftRun.findFirstOrThrow()).toMatchObject({ shiftsAdded: 0, shiftsSkipped: 1 });
    });
  });

  describe('when the model proposes a replacement after a skipped Shift', () => {
    beforeEach(async () => {
      await addBarShift({ startsAt: '2026-01-14T12:00:00.000Z', endsAt: '2026-01-14T18:00:00.000Z' });
      app.answerModel.callToolWith([
        [proposal({ date: '2026-01-14', start: '12:00', end: '16:00' })],
        [proposal({ date: '2026-01-15', start: '12:00', end: '16:00' })],
      ]);
      await draft();
    });

    it('saves the replacement', async () => {
      expect(await shiftStarts()).toEqual(['2026-01-15T12:00:00.000Z']);
    });

    it('gives the model the reason, then Added', () => {
      expect(app.answerModel.toolCallReplies.map(({ accepted }) => accepted)).toEqual([false, true]);
    });
  });

  describe('when the Owner adds a clashing Shift while the draft runs', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [
          async () => {
            await app.request('POST', `${path}/rotas/${NEXT_WEEK}/shifts`, {
              as: OWNER,
              body: { staffMemberId: sam.id, startsAt: '2026-01-15T12:00:00.000Z', endsAt: '2026-01-15T18:00:00.000Z' },
            });
          },
          proposal({ date: '2026-01-15', start: '14:00', end: '20:00' }),
        ],
      ]);
      await draft();
    });

    it("skips the AI's proposal as an overlap with the Owner's Shift", () => {
      expect(skippedIn(body).map(({ reasons }) => reasons)).toEqual([[{ code: 'overlaps', department: 'Kitchen' }]]);
    });

    it("keeps the Owner's Shift", async () => {
      expect(await shiftStarts()).toEqual(['2026-01-15T12:00:00.000Z']);
    });
  });
});
