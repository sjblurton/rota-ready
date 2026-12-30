import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createShiftNeed,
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
const NOON_TO_TEN = [{ opensAt: '12:00', closesAt: '22:00' }];
const THURSDAY_EVENING = { weekday: 4, startTime: '17:00', endTime: '22:30', headcount: 1 };

type ProposalArguments = { date: string; start: string; end: string };

function proposal({ date, start, end }: ProposalArguments) {
  return { staff_member: 's1', date, start, end, role: 'Chef' };
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft Until close', () => {
  let app: TestApp;
  let venue: { id: string };
  let path: string;

  async function setOpeningHours(periods: { opensAt: string; closesAt: string }[]) {
    await app.request('PUT', `${path}/opening-hours`, { as: OWNER, body: { weekdays: EVERY_DAY, periods } });
  }

  async function setCloseDownMinutes(closeDownMinutes: number) {
    await app.db.department.updateMany({ where: { venueId: venue.id }, data: { closeDownMinutes } });
  }

  async function draft(shift: ProposalArguments, weekStart = NEXT_WEEK) {
    app.answerModel.callToolWith([[proposal(shift)]]);
    const response = await app.request('POST', `${path}/rotas/${weekStart}/draft`, { as: OWNER, body: {} });
    await response.text();
  }

  async function savedShifts(weekStart = NEXT_WEEK) {
    const rota = await app.request('GET', `${path}/rotas/${weekStart}`, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { endsAt: string; untilClose: boolean }[] };
    return shifts.map(({ endsAt, untilClose }) => ({ endsAt, untilClose }));
  }

  async function addShiftNeed(
    roleName: string,
    shiftNeed: typeof THURSDAY_EVENING | { startTime?: string; endTime: null },
  ) {
    const { id: roleId } = await app.db.role.findFirstOrThrow({ where: { venueId: venue.id, name: roleName } });
    await app.request('POST', `${path}/shift-needs`, {
      as: OWNER,
      body: { ...THURSDAY_EVENING, ...shiftNeed, roleId },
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
    await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await setOpeningHours(NOON_TO_TEN);
  });

  afterEach(() => app.close());

  describe('when the model types an end at close plus Close-down Time', () => {
    beforeEach(() => draft({ date: '2026-01-13', start: '17:00', end: '22:30' }));

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-13T22:30:00.000Z', untilClose: true }]);
    });

    it('tells the model it was added as Until close', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: true, reply: 'Added, as Until close. Sam Jones: 5 h 30 min' },
      ]);
    });
  });

  describe('when the model types an end 15 minutes before close plus Close-down Time', () => {
    beforeEach(() => draft({ date: '2026-01-13', start: '17:00', end: '22:15' }));

    it('keeps the typed time', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-13T22:15:00.000Z', untilClose: false }]);
    });

    it('does not tell the model it was Until close', () => {
      expect(app.answerModel.toolCallReplies).toEqual([{ accepted: true, reply: 'Added. Sam Jones: 5 h 15 min' }]);
    });
  });

  describe('when the model sends "close" itself', () => {
    beforeEach(() => draft({ date: '2026-01-13', start: '17:00', end: 'close' }));

    it('replies as for any other added Shift', () => {
      expect(app.answerModel.toolCallReplies).toEqual([{ accepted: true, reply: 'Added. Sam Jones: 5 h 30 min' }]);
    });
  });

  describe("when the model types an end at a Special Day's later close plus Close-down Time", () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/special-days`, {
        as: OWNER,
        body: { date: '2026-01-15', note: 'Private party', periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      });
      await draft({ date: '2026-01-15', start: '17:00', end: '23:30' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T23:30:00.000Z', untilClose: true }]);
    });
  });

  describe('when the model types an end at the usual close plus Close-down Time on a Special Day that closes later', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/special-days`, {
        as: OWNER,
        body: { date: '2026-01-15', note: 'Private party', periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      });
      await draft({ date: '2026-01-15', start: '17:00', end: '22:30' });
    });

    it('keeps the typed time', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T22:30:00.000Z', untilClose: false }]);
    });
  });

  describe('when the model types an end at a close that is after midnight', () => {
    beforeEach(async () => {
      await setOpeningHours([{ opensAt: '17:00', closesAt: '01:00' }]);
      await draft({ date: '2026-01-13', start: '17:00', end: '01:30' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-14T01:30:00.000Z', untilClose: true }]);
    });
  });

  describe('when the model types an end at close with a Close-down Time of nothing', () => {
    beforeEach(async () => {
      await setCloseDownMinutes(0);
      await draft({ date: '2026-01-13', start: '17:00', end: '22:00' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-13T22:00:00.000Z', untilClose: true }]);
    });
  });

  describe("when the model types a lunch Shift's end at the lunch close plus Close-down Time, with lunch and dinner opening hours", () => {
    beforeEach(async () => {
      await setOpeningHours([
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '17:00', closesAt: '22:00' },
      ]);
      await draft({ date: '2026-01-13', start: '11:00', end: '15:30' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-13T15:30:00.000Z', untilClose: true }]);
    });
  });

  describe('when the model types an end at the dinner close plus Close-down Time for a Shift that starts before lunch closes', () => {
    beforeEach(async () => {
      await setOpeningHours([
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '17:00', closesAt: '22:00' },
      ]);
      await draft({ date: '2026-01-13', start: '11:00', end: '22:30' });
    });

    it('keeps the typed time', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-13T22:30:00.000Z', untilClose: false }]);
    });
  });

  describe('when the model types an end that a Shift Need for that Role and day has as its fixed end', () => {
    beforeEach(async () => {
      await addShiftNeed('Chef', THURSDAY_EVENING);
      await draft({ date: '2026-01-15', start: '17:00', end: '22:30' });
    });

    it('keeps the typed time', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T22:30:00.000Z', untilClose: false }]);
    });

    it('does not tell the model it was Until close', () => {
      expect(app.answerModel.toolCallReplies).toEqual([{ accepted: true, reply: 'Added. Sam Jones: 5 h 30 min' }]);
    });
  });

  describe('when the model types an end that one Shift Need for that Role and day fixes and another leaves Until close', () => {
    beforeEach(async () => {
      await addShiftNeed('Chef', THURSDAY_EVENING);
      await addShiftNeed('Chef', { endTime: null });
      await draft({ date: '2026-01-15', start: '17:00', end: '22:30' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T22:30:00.000Z', untilClose: true }]);
    });
  });

  describe('when the model types a dinner end that a Shift Need fixes while only a lunch Shift Need for that Role and day is Until close', () => {
    beforeEach(async () => {
      await setOpeningHours([
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '17:00', closesAt: '22:00' },
      ]);
      await addShiftNeed('Chef', { startTime: '11:00', endTime: null });
      await addShiftNeed('Chef', THURSDAY_EVENING);
      await draft({ date: '2026-01-15', start: '17:00', end: '22:30' });
    });

    it('keeps the typed time of the dinner Shift', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T22:30:00.000Z', untilClose: false }]);
    });
  });

  describe('when the model types an end that only a Shift Need for another Role has as its fixed end', () => {
    beforeEach(async () => {
      await createRole(app.db, { venueId: venue.id, name: 'Sous Chef' });
      await addShiftNeed('Sous Chef', THURSDAY_EVENING);
      await draft({ date: '2026-01-15', start: '17:00', end: '22:30' });
    });

    it('saves the Shift as Until close', async () => {
      expect(await savedShifts()).toEqual([{ endsAt: '2026-01-15T22:30:00.000Z', untilClose: true }]);
    });
  });

  describe.each([
    {
      change: 'the clocks go forward',
      weekStart: '2026-03-23',
      date: '2026-03-28',
      end: '02:30',
      endsAt: '2026-03-29T01:30:00.000Z',
    },
    {
      change: 'the clocks go back',
      weekStart: '2026-10-19',
      date: '2026-10-24',
      end: '01:30',
      endsAt: '2026-10-25T00:30:00.000Z',
    },
  ])(
    'when the model types an end an hour of real time after a 00:30 close as $change',
    ({ weekStart, date, end, endsAt }) => {
      beforeEach(async () => {
        await setCloseDownMinutes(60);
        await setOpeningHours([{ opensAt: '17:00', closesAt: '00:30' }]);
        await draft({ date, start: '17:00', end }, weekStart);
      });

      it('saves the Shift as Until close', async () => {
        expect(await savedShifts(weekStart)).toEqual([{ endsAt, untilClose: true }]);
      });
    },
  );
});
