import { beforeEach, describe, expect, it } from 'vitest';
import {
  closesOn,
  shiftFormSchema,
  shiftRequestSchema,
  untilCloseEndIn,
  untilCloseEndsAt,
  type DepartmentClose,
  type WeekCloses,
} from './shift.js';

const LONDON = 'Europe/London';
const WEDNESDAY = 3;
const THURSDAY = 4;
const SATURDAY = 6;
const STAFF_MEMBER_ID = '6b3f1c2e-8d4a-4f5b-9c7e-1a2b3c4d5e6f';

describe('untilCloseEndsAt', () => {
  let endsAt: Date | null;

  describe('when a Wednesday has lunch 12:00–15:00 and dinner 18:00–23:00 with 60 minutes to close down', () => {
    const departmentClose: DepartmentClose = {
      timeZone: LONDON,
      specialDays: [],
      closeDownMinutes: 60,
      periods: [
        { weekday: WEDNESDAY, opensAt: '12:00', closesAt: '15:00' },
        { weekday: WEDNESDAY, opensAt: '18:00', closesAt: '23:00' },
      ],
    };

    describe('when the Shift starts at 17:00, between the two periods', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T16:00:00.000Z'), departmentClose);
      });

      it('ends an hour after dinner closes, at midnight', () => {
        expect(endsAt?.toISOString()).toBe('2026-07-15T23:00:00.000Z');
      });
    });

    describe('when the Shift starts at 10:00, before lunch', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T09:00:00.000Z'), departmentClose);
      });

      it('ends an hour after lunch closes, at 16:00', () => {
        expect(endsAt?.toISOString()).toBe('2026-07-15T15:00:00.000Z');
      });
    });

    describe('when the Shift starts at 23:30, after the last period', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T22:30:00.000Z'), departmentClose);
      });

      it('has no close to end at', () => {
        expect(endsAt).toBeNull();
      });
    });

    describe('when the Shift is on Thursday, which has no periods', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-16T16:00:00.000Z'), departmentClose);
      });

      it('has no close to end at', () => {
        expect(endsAt).toBeNull();
      });
    });
  });

  describe('when a Wednesday is open 18:00–02:00 with 30 minutes to close down', () => {
    const departmentClose: DepartmentClose = {
      timeZone: LONDON,
      specialDays: [],
      closeDownMinutes: 30,
      periods: [{ weekday: WEDNESDAY, opensAt: '18:00', closesAt: '02:00' }],
    };

    describe('when the Shift starts at 19:00 on Wednesday', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T18:00:00.000Z'), departmentClose);
      });

      it('ends at 02:30 on Thursday', () => {
        expect(endsAt?.toISOString()).toBe('2026-07-16T01:30:00.000Z');
      });
    });

    describe("when the Shift starts at 00:30 on Thursday, inside Wednesday's period", () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T23:30:00.000Z'), departmentClose);
      });

      it("ends after Wednesday's period, at 02:30", () => {
        expect(endsAt?.toISOString()).toBe('2026-07-16T01:30:00.000Z');
      });
    });
  });

  describe('when a Wednesday is open 18:00–23:00 with 60 minutes to close down and has Special Days', () => {
    const departmentClose: DepartmentClose = {
      timeZone: LONDON,
      closeDownMinutes: 60,
      periods: [
        { weekday: WEDNESDAY, opensAt: '18:00', closesAt: '23:00' },
        { weekday: THURSDAY, opensAt: '18:00', closesAt: '23:00' },
      ],
      specialDays: [
        { date: '2026-07-15', periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
        { date: '2026-07-16', periods: [] },
        { date: '2026-07-21', periods: [{ opensAt: '20:00', closesAt: '02:00' }] },
      ],
    };

    describe('when the Shift starts at 17:00 on a Wednesday whose Special Day closes at 21:00', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-15T16:00:00.000Z'), departmentClose);
      });

      it("ends an hour after the Special Day's close, at 22:00", () => {
        expect(endsAt?.toISOString()).toBe('2026-07-15T21:00:00.000Z');
      });
    });

    describe('when the Shift starts at 17:00 on a Thursday whose Special Day closes the Venue', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-16T16:00:00.000Z'), departmentClose);
      });

      it('has no close to end at', () => {
        expect(endsAt).toBeNull();
      });
    });

    describe('when the Shift starts at 17:00 on a Tuesday, closed every week, whose Special Day opens 20:00–02:00', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-21T16:00:00.000Z'), departmentClose);
      });

      it('ends an hour after the Special Day closes, at 03:00 on Wednesday', () => {
        expect(endsAt?.toISOString()).toBe('2026-07-22T02:00:00.000Z');
      });
    });

    describe("when the Shift starts at 00:30 on Wednesday, inside Tuesday's Special Day", () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-21T23:30:00.000Z'), departmentClose);
      });

      it("ends an hour after Tuesday's Special Day closes, at 03:00", () => {
        expect(endsAt?.toISOString()).toBe('2026-07-22T02:00:00.000Z');
      });
    });

    describe('when the Shift starts at 17:00 on the next Wednesday, with no Special Day', () => {
      beforeEach(() => {
        endsAt = untilCloseEndsAt(new Date('2026-07-22T16:00:00.000Z'), departmentClose);
      });

      it("ends an hour after Wednesday's Opening Hours close, at midnight", () => {
        expect(endsAt?.toISOString()).toBe('2026-07-22T23:00:00.000Z');
      });
    });
  });

  describe.each([
    {
      change: 'go forward',
      startsAt: '2026-03-28T18:00:00.000Z',
      expected: '2026-03-29T02:00:00.000Z',
      length: 'eight hours after an 18:00 GMT start, ending 03:00 BST',
    },
    {
      change: 'go back',
      startsAt: '2026-10-24T19:00:00.000Z',
      expected: '2026-10-25T03:00:00.000Z',
      length: 'nine hours after a 20:00 BST start, ending 03:00 GMT',
    },
  ])('when the clocks $change during a Saturday open 18:00–02:00', ({ startsAt, expected, length }) => {
    beforeEach(() => {
      endsAt = untilCloseEndsAt(new Date(startsAt), {
        timeZone: LONDON,
        specialDays: [],
        closeDownMinutes: 60,
        periods: [{ weekday: SATURDAY, opensAt: '18:00', closesAt: '02:00' }],
      });
    });

    it(`ends ${length}`, () => {
      expect(endsAt?.toISOString()).toBe(expected);
    });
  });
});

describe('closesOn', () => {
  let closes: string[];

  describe('when Tuesday is open 18:00–02:00 and Wednesday has lunch 12:00–15:00 and dinner 18:00–23:00', () => {
    const departmentClose: DepartmentClose = {
      timeZone: LONDON,
      specialDays: [],
      closeDownMinutes: 60,
      periods: [
        { weekday: 2, opensAt: '18:00', closesAt: '02:00' },
        { weekday: WEDNESDAY, opensAt: '12:00', closesAt: '15:00' },
        { weekday: WEDNESDAY, opensAt: '18:00', closesAt: '23:00' },
      ],
    };

    beforeEach(() => {
      closes = closesOn('2026-07-15', departmentClose).map((closeAt) => closeAt.toISOString());
    });

    it("lists Tuesday night's 02:00 close, then lunch's and dinner's closes, in order", () => {
      expect(closes).toEqual(['2026-07-15T01:00:00.000Z', '2026-07-15T14:00:00.000Z', '2026-07-15T22:00:00.000Z']);
    });
  });

  describe("when Tuesday's only period closes at 23:00", () => {
    beforeEach(() => {
      closes = closesOn('2026-07-15', {
        timeZone: LONDON,
        specialDays: [],
        closeDownMinutes: 60,
        periods: [{ weekday: 2, opensAt: '18:00', closesAt: '23:00' }],
      }).map((closeAt) => closeAt.toISOString());
    });

    it('lists no close on Wednesday', () => {
      expect(closes).toEqual([]);
    });
  });
});

describe('untilCloseEndIn', () => {
  const weekCloses: WeekCloses = {
    timeZone: LONDON,
    closeDownMinutes: 30,
    days: [
      {
        date: '2026-07-15',
        closedDay: null,
        closesAt: ['2026-07-15T01:00:00.000Z', '2026-07-15T14:00:00.000Z', '2026-07-15T22:00:00.000Z'],
      },
    ],
  };
  let endsAt: Date | null;

  describe.each([
    {
      startsAt: '2026-07-14T23:30:00.000Z',
      start: '00:30',
      expected: '2026-07-15T01:30:00.000Z',
      close: "the night before's 02:00 close",
    },
    {
      startsAt: '2026-07-15T09:00:00.000Z',
      start: '10:00',
      expected: '2026-07-15T14:30:00.000Z',
      close: "lunch's 15:00 close",
    },
    {
      startsAt: '2026-07-15T16:00:00.000Z',
      start: '17:00',
      expected: '2026-07-15T22:30:00.000Z',
      close: "dinner's 23:00 close",
    },
  ])('when the Shift starts at $start, before $close', ({ startsAt, expected }) => {
    beforeEach(() => {
      endsAt = untilCloseEndIn(new Date(startsAt), weekCloses);
    });

    it('ends 30 minutes after the next close', () => {
      expect(endsAt?.toISOString()).toBe(expected);
    });
  });

  describe('when the Shift starts after the last close', () => {
    beforeEach(() => {
      endsAt = untilCloseEndIn(new Date('2026-07-15T22:30:00.000Z'), weekCloses);
    });

    it('has no close to end at', () => {
      expect(endsAt).toBeNull();
    });
  });

  describe('when the Shift starts on a day the Week does not hold', () => {
    beforeEach(() => {
      endsAt = untilCloseEndIn(new Date('2026-07-16T16:00:00.000Z'), weekCloses);
    });

    it('has no close to end at', () => {
      expect(endsAt).toBeNull();
    });
  });
});

describe('shiftFormSchema with Until Close', () => {
  const weekCloses: WeekCloses = {
    timeZone: LONDON,
    closeDownMinutes: 60,
    days: [{ date: '2026-07-15', closedDay: null, closesAt: ['2026-07-15T22:00:00.000Z'] }],
  };
  let result: ReturnType<ReturnType<typeof shiftFormSchema>['safeParse']>;

  describe('when an Until Close Shift starts at 17:00 with no end time chosen', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('sends it as Until Close, leaving the end for the API to work out', () => {
      expect(result.data).toEqual({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
        untilClose: true,
        roleId: null,
        notes: null,
      });
    });
  });

  describe('when an Until Close Shift starts after the last period', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '23:30',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it with the no-close key on Until Close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['untilClose'], message: 'validation.shiftNoClose' }),
      ]);
    });
  });

  describe('when an Until Close Shift would run from 06:00 to midnight', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '06:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it with the too-long key on Until Close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['untilClose'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the Staff Member already has a Shift from 23:30 and adds an Until Close Shift at 17:00', () => {
    beforeEach(() => {
      result = shiftFormSchema(
        () => weekCloses,
        [
          {
            staffMemberId: STAFF_MEMBER_ID,
            startsAt: '2026-07-15T22:30:00.000Z',
            endsAt: '2026-07-16T01:00:00.000Z',
          },
        ],
      ).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it as overlapping, using the midnight close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
      ]);
    });
  });

  describe("when the Staff Member already has a Shift from 23:30, and the Until Close Shift's Role decides its Department", () => {
    const BAR_ROLE_ID = '0f9e8d7c-6b5a-4c3d-8e1f-2a3b4c5d6e7f';
    const kitchenClose: WeekCloses = {
      ...weekCloses,
      closeDownMinutes: 30,
      days: [{ date: '2026-07-15', closedDay: null, closesAt: ['2026-07-15T21:00:00.000Z'] }],
    };
    const lateShift = {
      staffMemberId: STAFF_MEMBER_ID,
      startsAt: '2026-07-15T22:30:00.000Z',
      endsAt: '2026-07-16T01:00:00.000Z',
    };

    function untilCloseShiftWithRole(roleId: string) {
      return shiftFormSchema(
        ({ roleId: chosen }) => (chosen === BAR_ROLE_ID ? weekCloses : kitchenClose),
        [lateShift],
      ).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
        roleId,
      });
    }

    it('accepts it in the Kitchen, which closes before the other Shift starts', () => {
      expect(untilCloseShiftWithRole('').success).toBe(true);
    });

    it("rejects it as overlapping in the Bar, using the Bar's later close", () => {
      expect(untilCloseShiftWithRole(BAR_ROLE_ID).error?.issues).toEqual([
        expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
      ]);
    });
  });

  describe('when the Shift is not Until Close and has no end time', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: false,
      });
    });

    it('marks the end time as required', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.required' }),
      ]);
    });
  });
});

describe('shiftRequestSchema with Until Close', () => {
  let result: ReturnType<typeof shiftRequestSchema.safeParse>;

  describe('when the request is Until Close with no end', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
        untilClose: true,
      });
    });

    it('accepts it', () => {
      expect(result.data).toMatchObject({ untilClose: true });
    });
  });

  describe('when the request is neither Until Close nor has an end', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
      });
    });

    it('rejects it', () => {
      expect(result.success).toBe(false);
    });
  });
});
