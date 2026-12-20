import { beforeEach, describe, expect, it } from 'vitest';
import {
  closedDayOn,
  endTimeOptions,
  hasShiftStarted,
  type ClosedDay,
  type DepartmentClose,
  quarterHourTimes,
  type EndTimeOption,
  rotaSchema,
  shiftEndsAt,
  shiftFormSchema,
  shiftFormValues,
  shiftRequestSchema,
  shiftTimesIssue,
  shiftTimesOneWeekLater,
} from './shift.js';
import { zonedTimeToUtc } from '../time/week.js';

const LONDON = 'Europe/London';
const HOUR_MS = 3_600_000;
const STAFF_MEMBER_ID = '6b3f1c2e-8d4a-4f5b-9c7e-1a2b3c4d5e6f';
const ROLE_ID = '0d9c4b7a-2e1f-4a3b-8c5d-6e7f8a9b0c1d';

describe('shiftEndsAt', () => {
  let startsAt: Date;
  let endsAt: Date;

  describe.each([
    {
      scenario: 'the end time is later the same day',
      date: '2026-07-15',
      start: '09:00',
      end: '17:00',
      hours: 8,
    },
    {
      scenario: 'the end time is earlier than the start time',
      date: '2026-07-15',
      start: '20:00',
      end: '02:00',
      hours: 6,
    },
    {
      scenario: 'the end time equals the start time',
      date: '2026-07-15',
      start: '09:00',
      end: '09:00',
      hours: 24,
    },
  ])('when $scenario', ({ date, start, end, hours }) => {
    beforeEach(() => {
      startsAt = zonedTimeToUtc({ localDate: date, time: start, timeZone: LONDON });
      endsAt = shiftEndsAt({ localDate: date, startTime: start, endTime: end, timeZone: LONDON });
    });

    it(`lasts ${hours} hours`, () => {
      expect(endsAt.getTime() - startsAt.getTime()).toBe(hours * HOUR_MS);
    });
  });

  describe.each([
    {
      change: 'the clocks go forward (last Sunday of March)',
      date: '2026-03-28',
      start: '20:00',
      end: '02:00',
      hours: 5,
    },
    {
      change: 'the clocks go back (last Sunday of October)',
      date: '2026-10-24',
      start: '22:00',
      end: '03:00',
      hours: 6,
    },
    {
      change: 'the repeated October hour, ending at the second 01:15',
      date: '2026-10-25',
      start: '01:30',
      end: '01:15',
      hours: 0.75,
    },
  ])('when an Overnight Shift spans $change', ({ date, start, end, hours }) => {
    beforeEach(() => {
      startsAt = zonedTimeToUtc({ localDate: date, time: start, timeZone: LONDON });
      endsAt = shiftEndsAt({ localDate: date, startTime: start, endTime: end, timeZone: LONDON });
    });

    it(`lasts ${hours} hours of real time`, () => {
      expect(endsAt.getTime() - startsAt.getTime()).toBe(hours * HOUR_MS);
    });
  });
});

describe('shiftTimesOneWeekLater', () => {
  const LONDON = 'Europe/London';
  let moved: { startsAt: Date; endsAt: Date };

  describe.each([
    {
      change: 'the clocks go forward in March',
      startsAt: '2026-03-23T18:00:00.000Z',
      endsAt: '2026-03-23T23:00:00.000Z',
      expected: { startsAt: '2026-03-30T17:00:00.000Z', endsAt: '2026-03-30T22:00:00.000Z' },
    },
    {
      change: 'the clocks go back in October',
      startsAt: '2026-10-19T17:00:00.000Z',
      endsAt: '2026-10-19T22:00:00.000Z',
      expected: { startsAt: '2026-10-26T18:00:00.000Z', endsAt: '2026-10-26T23:00:00.000Z' },
    },
  ])('when an 18:00–23:00 Shift moves a Week on across $change', ({ startsAt, endsAt, expected }) => {
    beforeEach(() => {
      moved = shiftTimesOneWeekLater({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) }, LONDON);
    });

    it('keeps it at 18:00–23:00 local time', () => {
      expect(moved).toEqual({ startsAt: new Date(expected.startsAt), endsAt: new Date(expected.endsAt) });
    });
  });

  describe('when an Overnight Shift moves onto the night the clocks go forward', () => {
    beforeEach(() => {
      moved = shiftTimesOneWeekLater(
        { startsAt: new Date('2026-03-21T20:00:00.000Z'), endsAt: new Date('2026-03-22T02:00:00.000Z') },
        LONDON,
      );
    });

    it('keeps it at 20:00–02:00 local time, an hour shorter', () => {
      expect(moved).toEqual({
        startsAt: new Date('2026-03-28T20:00:00.000Z'),
        endsAt: new Date('2026-03-29T01:00:00.000Z'),
      });
    });
  });

  describe('when a 01:30 start moves onto the night the clocks go forward, when 01:30 never happens', () => {
    beforeEach(() => {
      moved = shiftTimesOneWeekLater(
        { startsAt: new Date('2026-03-22T01:30:00.000Z'), endsAt: new Date('2026-03-22T05:00:00.000Z') },
        LONDON,
      );
    });

    it('starts it at 02:30, the same moment an hour later on the clock, and keeps the 05:00 end', () => {
      expect(moved).toEqual({
        startsAt: new Date('2026-03-29T01:30:00.000Z'),
        endsAt: new Date('2026-03-29T04:00:00.000Z'),
      });
    });
  });

  describe('when a 01:30 start moves onto the night the clocks go back, when 01:30 happens twice', () => {
    beforeEach(() => {
      moved = shiftTimesOneWeekLater(
        { startsAt: new Date('2026-10-18T00:30:00.000Z'), endsAt: new Date('2026-10-18T04:00:00.000Z') },
        LONDON,
      );
    });

    it('starts it at the first 01:30 and keeps the 05:00 end', () => {
      expect(moved).toEqual({
        startsAt: new Date('2026-10-25T00:30:00.000Z'),
        endsAt: new Date('2026-10-25T05:00:00.000Z'),
      });
    });
  });
});

describe('shiftTimesIssue', () => {
  const startsAt = new Date('2026-07-15T08:00:00Z');
  let issue: string | null;

  describe.each([
    { scenario: 'the end is before the start', hours: -1, expected: 'validation.shiftEndsBeforeStart' },
    { scenario: 'the end equals the start', hours: 0, expected: 'validation.shiftEndsBeforeStart' },
    { scenario: 'the Shift lasts exactly 16 hours', hours: 16, expected: null },
    { scenario: 'the Shift lasts 17 hours', hours: 17, expected: 'validation.shiftTooLong' },
  ])('when $scenario', ({ hours, expected }) => {
    beforeEach(() => {
      issue = shiftTimesIssue(startsAt, new Date(startsAt.getTime() + hours * HOUR_MS));
    });

    it(`returns ${expected ?? 'no issue'}`, () => {
      expect(issue).toBe(expected);
    });
  });
});

describe('shiftRequestSchema', () => {
  const staffMemberId = STAFF_MEMBER_ID;
  let result: ReturnType<typeof shiftRequestSchema.safeParse>;

  describe('when the times come from toISOString and last 8 hours', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: new Date('2026-07-15T08:00:00Z').toISOString(),
        endsAt: new Date('2026-07-15T16:00:00Z').toISOString(),
      });
    });

    it('accepts them', () => {
      expect(result.success).toBe(true);
    });
  });

  describe('when the Shift lasts 17 hours', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T06:00:00Z',
        endsAt: '2026-07-15T23:00:00Z',
      });
    });

    it('rejects it with the too-long key on endsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endsAt'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the start is not on a quarter hour', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T08:10:00.000Z',
        endsAt: '2026-07-15T16:00:00.000Z',
      });
    });

    it('rejects it with the quarter-hour key on startsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['startsAt'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });

  describe('when the end has seconds', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T08:00:00.000Z',
        endsAt: '2026-07-15T16:00:30.000Z',
      });
    });

    it('rejects it with the quarter-hour key on endsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endsAt'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });
});

describe('shiftFormSchema', () => {
  const staffMemberId = STAFF_MEMBER_ID;
  const schema = shiftFormSchema(() => ({ timeZone: LONDON, closeDownMinutes: 60, days: [] }));
  let result: ReturnType<typeof schema.safeParse>;

  describe('when the form has a 20:00–02:00 Shift on a summer day', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '20:00',
        endTime: '02:00',
      });
    });

    it('gives the request body in UTC, ending the next morning', () => {
      expect(result.data).toEqual({
        staffMemberId,
        startsAt: '2026-07-15T19:00:00.000Z',
        endsAt: '2026-07-16T01:00:00.000Z',
        untilClose: false,
        roleId: null,
        notes: null,
      });
    });
  });

  describe('when the form has a Role and notes with spaces around them', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '18:00',
        endTime: '23:00',
        roleId: ROLE_ID,
        notes: ' Cash up at close ',
      });
    });

    it('sends the Role and the notes trimmed', () => {
      expect(result.data).toMatchObject({ roleId: ROLE_ID, notes: 'Cash up at close' });
    });
  });

  describe('when the Role and notes are left blank', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '18:00',
        endTime: '23:00',
        roleId: '',
        notes: '',
      });
    });

    it("sends no Role, so the Staff Member's usual Role is used, and no notes", () => {
      expect(result.data).toMatchObject({ roleId: null, notes: null });
    });
  });

  describe.each([{ field: 'notes', value: 'N'.repeat(501), message: 'validation.shiftNotesTooLong' }])(
    'when the $field is longer than allowed',
    ({ field, value, message }) => {
      beforeEach(() => {
        result = schema.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '18:00',
          endTime: '23:00',
          [field]: value,
        });
      });

      it('puts the too-long message on that field', () => {
        expect(result.error?.issues).toEqual([expect.objectContaining({ path: [field], message })]);
      });
    },
  );

  describe('when the form has a 17-hour Shift', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '06:00',
        endTime: '23:00',
      });
    });

    it('rejects it with the too-long key on the end time', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the end time equals the start time', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '09:00',
        endTime: '09:00',
      });
    });

    it('treats it as 24 hours and rejects it as too long', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when no Staff Member or start time is chosen', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId: '',
        date: '2026-07-15',
        startTime: '',
        endTime: '17:00',
      });
    });

    it('marks both as required', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['staffMemberId'], message: 'validation.required' }),
        expect.objectContaining({ path: ['startTime'], message: 'validation.required' }),
      ]);
    });
  });

  describe('when the start time is not on a quarter hour', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '09:10',
        endTime: '17:00',
      });
    });

    it('rejects it with the quarter-hour key on the start time', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['startTime'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });

  describe('when the Staff Member already has a Shift that day from 12:00 to 18:00', () => {
    const existing = {
      staffMemberId,
      startsAt: '2026-07-15T11:00:00.000Z',
      endsAt: '2026-07-15T17:00:00.000Z',
    };
    const schemaWithShift = shiftFormSchema(() => ({ timeZone: LONDON, closeDownMinutes: 60, days: [] }), [existing]);

    describe('when the new Shift overlaps it', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '17:00',
          endTime: '22:00',
        });
      });

      it('rejects it with the overlap key on the form as a whole', () => {
        expect(result.error?.issues).toEqual([
          expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
        ]);
      });
    });

    describe('when the new Shift starts as it ends', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '18:00',
          endTime: '22:00',
        });
      });

      it('accepts it', () => {
        expect(result.success).toBe(true);
      });
    });

    describe('when the overlapping Shift is for another Staff Member', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a',
          date: '2026-07-15',
          startTime: '17:00',
          endTime: '22:00',
        });
      });

      it('accepts it', () => {
        expect(result.success).toBe(true);
      });
    });
  });
});

describe('shiftFormValues', () => {
  let values: ReturnType<typeof shiftFormValues>;

  describe('when an Overnight Shift runs from 20:00 to 02:00 on a summer evening', () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T19:00:00.000Z',
          endsAt: '2026-07-16T01:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: null,
        },
        timeZone: LONDON,
      });
    });

    it('gives its start day and wall-clock times in the Venue timezone', () => {
      expect(values).toEqual({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '20:00',
        endTime: '02:00',
        untilClose: false,
        roleId: ROLE_ID,
        notes: '',
      });
    });
  });

  describe('when the Shift has a Role and notes', () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T17:00:00.000Z',
          endsAt: '2026-07-15T22:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: 'Cash up at close',
        },
        timeZone: LONDON,
      });
    });

    it('fills them in', () => {
      expect(values).toMatchObject({ roleId: ROLE_ID, notes: 'Cash up at close' });
    });
  });

  describe("when the Shift has the Staff Member's usual Role", () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T17:00:00.000Z',
          endsAt: '2026-07-15T22:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: null,
        },
        timeZone: LONDON,
        usualRoleId: ROLE_ID,
      });
    });

    it('leaves the Role on the usual one, so a Shift moved to someone else takes theirs', () => {
      expect(values).toMatchObject({ roleId: '' });
    });
  });
});

describe('rotaSchema', () => {
  let wasSuccessful: boolean;

  describe('when weekStart is a Tuesday', () => {
    beforeEach(() => {
      wasSuccessful = rotaSchema.safeParse({ weekStart: '2026-11-17', status: 'draft', shifts: [] }).success;
    });

    it('rejects it', () => {
      expect(wasSuccessful).toBe(false);
    });
  });
});

describe('quarterHourTimes', () => {
  let times: string[];

  beforeEach(() => {
    times = quarterHourTimes();
  });

  it('lists all 96 quarter hours of the day', () => {
    expect(times).toHaveLength(96);
  });

  it('starts at midnight in 15-minute steps', () => {
    expect(times.slice(0, 3)).toEqual(['00:00', '00:15', '00:30']);
  });

  it('uses the 24-hour clock, ending at 23:45', () => {
    expect([times[52], times.at(-1)]).toEqual(['13:00', '23:45']);
  });
});

describe('endTimeOptions', () => {
  let times: EndTimeOption[];

  describe('when the start is 18:00', () => {
    beforeEach(() => {
      times = endTimeOptions('18:00');
    });

    it('starts a quarter hour after the start, 15 minutes long', () => {
      expect(times[0]).toEqual({ time: '18:15', nextDay: false, lengthMinutes: 15 });
    });

    it('runs to 23:45 on the same day', () => {
      expect(times[22]).toEqual({ time: '23:45', nextDay: false, lengthMinutes: 345 });
    });

    it('carries on from 00:00 as the next day', () => {
      expect(times[23]).toEqual({ time: '00:00', nextDay: true, lengthMinutes: 360 });
    });

    it('ends at 17:45 the next day, leaving out the start itself', () => {
      expect([times.length, times.at(-1)]).toEqual([95, { time: '17:45', nextDay: true, lengthMinutes: 1425 }]);
    });
  });

  describe('when the start is 23:45', () => {
    beforeEach(() => {
      times = endTimeOptions('23:45');
    });

    it('starts at 00:00 the next day', () => {
      expect(times[0]).toEqual({ time: '00:00', nextDay: true, lengthMinutes: 15 });
    });
  });

  describe('when no start is chosen yet', () => {
    beforeEach(() => {
      times = endTimeOptions('');
    });

    it('lists the whole day from midnight, with no length or next day', () => {
      expect([times.length, times[0], times.at(-1)]).toEqual([
        96,
        { time: '00:00', nextDay: false, lengthMinutes: null },
        { time: '23:45', nextDay: false, lengthMinutes: null },
      ]);
    });
  });
});

describe('closedDayOn', () => {
  const TUESDAY = '2026-12-08';
  const SUNDAY = '2026-12-13';
  const tuesdayToSaturday = [2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: '12:00', closesAt: '23:00' }));
  let departmentClose: DepartmentClose;
  let closedDay: ClosedDay | null;

  describe('when the Department opens Tuesday to Saturday', () => {
    beforeEach(() => {
      departmentClose = { timeZone: LONDON, closeDownMinutes: 30, periods: tuesdayToSaturday, specialDays: [] };
    });

    describe('when the day is a Sunday', () => {
      beforeEach(() => {
        closedDay = closedDayOn(SUNDAY, departmentClose);
      });

      it('is closed by the usual week, on Sundays', () => {
        expect(closedDay).toEqual({ closedBy: 'usualWeek', weekday: 7 });
      });
    });

    describe('when the day is a Tuesday', () => {
      beforeEach(() => {
        closedDay = closedDayOn(TUESDAY, departmentClose);
      });

      it('is open', () => {
        expect(closedDay).toBeNull();
      });
    });

    describe('when the Tuesday is a closed Special Day', () => {
      beforeEach(() => {
        departmentClose = { ...departmentClose, specialDays: [{ date: TUESDAY, periods: [] }] };
        closedDay = closedDayOn(TUESDAY, departmentClose);
      });

      it('is closed by the Special Day', () => {
        expect(closedDay).toEqual({ closedBy: 'specialDay' });
      });
    });

    describe('when the Sunday is a Special Day with its own hours', () => {
      beforeEach(() => {
        departmentClose = {
          ...departmentClose,
          specialDays: [{ date: SUNDAY, periods: [{ opensAt: '12:00', closesAt: '16:00' }] }],
        };
        closedDay = closedDayOn(SUNDAY, departmentClose);
      });

      it('is open', () => {
        expect(closedDay).toBeNull();
      });
    });
  });

  describe('when the Department has no Opening Hours set yet', () => {
    beforeEach(() => {
      departmentClose = { timeZone: LONDON, closeDownMinutes: 30, periods: [], specialDays: [] };
      closedDay = closedDayOn(SUNDAY, departmentClose);
    });

    it('counts no weekday as closed', () => {
      expect(closedDay).toBeNull();
    });
  });
});

describe('hasShiftStarted', () => {
  const now = new Date('2026-07-15T12:00:00Z');
  let hasStarted: boolean;

  describe.each([
    { scenario: "it starts on today's morning", date: '2026-07-15', startTime: '09:00', expected: true },
    { scenario: 'it starts at this very minute', date: '2026-07-15', startTime: '13:00', expected: true },
    { scenario: "it starts on today's evening", date: '2026-07-15', startTime: '18:00', expected: false },
    { scenario: 'it started yesterday evening', date: '2026-07-14', startTime: '23:00', expected: true },
    { scenario: 'no start time is chosen yet', date: '2026-07-14', startTime: '', expected: false },
  ])('when $scenario, at 13:00 in London', ({ date, startTime, expected }) => {
    beforeEach(() => {
      hasStarted = hasShiftStarted({ date, startTime }, LONDON, now);
    });

    it(`returns ${String(expected)}`, () => {
      expect(hasStarted).toBe(expected);
    });
  });
});
