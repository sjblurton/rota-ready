import { beforeEach, describe, expect, it } from 'vitest';
import {
  unavailableClashDays,
  unavailableClashesOf,
  unavailableOn,
  type StaffMemberUnavailable,
  type UnavailableClash,
} from './unavailable-clash.js';

const LONDON = 'Europe/London';
const NOTHING: StaffMemberUnavailable = { dates: [], everyWeek: [] };

function shiftOf(startsAt: string, endsAt: string) {
  return { startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
}

describe('unavailableClashDays', () => {
  let clashDays: string[];

  describe('when Susan is Unavailable on 8 to 10 December', () => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      dates: [{ firstDate: '2026-12-08', lastDate: '2026-12-10' }],
    };

    describe.each([
      {
        case: 'a Shift on the 9th',
        startsAt: '2026-12-09T09:00:00Z',
        endsAt: '2026-12-09T17:00:00Z',
        expected: ['2026-12-09'],
      },
      { case: 'a Shift on the 7th', startsAt: '2026-12-07T09:00:00Z', endsAt: '2026-12-07T17:00:00Z', expected: [] },
      { case: 'a Shift on the 11th', startsAt: '2026-12-11T09:00:00Z', endsAt: '2026-12-11T17:00:00Z', expected: [] },
      {
        case: 'an Overnight Shift from the 7th into the 8th',
        startsAt: '2026-12-07T22:00:00Z',
        endsAt: '2026-12-08T02:00:00Z',
        expected: ['2026-12-08'],
      },
      {
        case: 'a Shift on the 7th that ends at midnight',
        startsAt: '2026-12-07T18:00:00Z',
        endsAt: '2026-12-08T00:00:00Z',
        expected: [],
      },
    ])('and she has $case', ({ startsAt, endsAt, expected }) => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf(startsAt, endsAt), unavailable, LONDON);
      });

      it('gives the days the Shift clashes on', () => {
        expect(clashDays).toEqual(expected);
      });
    });
  });

  describe('when Susan is Unavailable on 1 July, in summer time', () => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      dates: [{ firstDate: '2026-07-01', lastDate: '2026-07-01' }],
    };

    describe('and she has a Shift ending at 00:30 on 1 July in London, which is 23:30 UTC on 30 June', () => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf('2026-06-30T17:00:00Z', '2026-06-30T23:30:00Z'), unavailable, LONDON);
      });

      it('clashes on 1 July, because the Venue is in London', () => {
        expect(clashDays).toEqual(['2026-07-01']);
      });
    });
  });

  describe('when Susan is Unavailable Monday to Friday before 12:00', () => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      everyWeek: [{ days: 'monday_to_friday', startsAt: null, endsAt: '12:00' }],
    };

    describe.each([
      {
        case: 'a Monday Shift from 09:00',
        startsAt: '2026-12-07T09:00:00Z',
        endsAt: '2026-12-07T17:00:00Z',
        expected: ['2026-12-07'],
      },
      {
        case: 'a Monday Shift from 12:00',
        startsAt: '2026-12-07T12:00:00Z',
        endsAt: '2026-12-07T17:00:00Z',
        expected: [],
      },
      {
        case: 'a Saturday Shift from 09:00',
        startsAt: '2026-12-12T09:00:00Z',
        endsAt: '2026-12-12T17:00:00Z',
        expected: [],
      },
    ])('and she has $case', ({ startsAt, endsAt, expected }) => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf(startsAt, endsAt), unavailable, LONDON);
      });

      it('gives the days the Shift clashes on', () => {
        expect(clashDays).toEqual(expected);
      });
    });
  });

  describe('when Susan is Unavailable every Tuesday after 22:00', () => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      everyWeek: [{ days: 'tuesday', startsAt: '22:00', endsAt: null }],
    };

    describe.each([
      {
        case: 'a Tuesday Shift until 23:00',
        startsAt: '2026-12-08T18:00:00Z',
        endsAt: '2026-12-08T23:00:00Z',
        expected: ['2026-12-08'],
      },
      {
        case: 'a Tuesday Shift until 22:00',
        startsAt: '2026-12-08T18:00:00Z',
        endsAt: '2026-12-08T22:00:00Z',
        expected: [],
      },
      {
        case: 'an Overnight Monday Shift until 02:00 on Tuesday',
        startsAt: '2026-12-07T20:00:00Z',
        endsAt: '2026-12-08T02:00:00Z',
        expected: [],
      },
    ])('and she has $case', ({ startsAt, endsAt, expected }) => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf(startsAt, endsAt), unavailable, LONDON);
      });

      it('gives the days the Shift clashes on', () => {
        expect(clashDays).toEqual(expected);
      });
    });
  });

  describe('when Susan is Unavailable every Monday, all day', () => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      everyWeek: [{ days: 'monday', startsAt: null, endsAt: null }],
    };

    describe('and she has an Overnight Sunday Shift into Monday', () => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf('2026-12-06T22:00:00Z', '2026-12-07T02:00:00Z'), unavailable, LONDON);
      });

      it('clashes on the Monday', () => {
        expect(clashDays).toEqual(['2026-12-07']);
      });
    });
  });

  describe.each([
    {
      change: 'the clocks go forward, on Sunday 29 March',
      clashing: { at: '08:00 BST', startsAt: '2026-03-29T07:00:00Z', endsAt: '2026-03-29T12:00:00Z' },
      clear: { at: '09:00 BST', startsAt: '2026-03-29T08:00:00Z', endsAt: '2026-03-29T12:00:00Z' },
    },
    {
      change: 'the clocks go back, on Sunday 25 October',
      clashing: { at: '08:30 GMT', startsAt: '2026-10-25T08:30:00Z', endsAt: '2026-10-25T12:00:00Z' },
      clear: { at: '09:00 GMT', startsAt: '2026-10-25T09:00:00Z', endsAt: '2026-10-25T12:00:00Z' },
    },
  ])('when Susan is Unavailable every Sunday before 09:00 and $change', ({ clashing, clear }) => {
    const unavailable: StaffMemberUnavailable = {
      ...NOTHING,
      everyWeek: [{ days: 'sunday', startsAt: null, endsAt: '09:00' }],
    };

    describe(`and she has a Shift from ${clashing.at}`, () => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf(clashing.startsAt, clashing.endsAt), unavailable, LONDON);
      });

      it('clashes, by the clock on the wall', () => {
        expect(clashDays).toEqual([clashing.startsAt.slice(0, 10)]);
      });
    });

    describe(`and she has a Shift from ${clear.at}`, () => {
      beforeEach(() => {
        clashDays = unavailableClashDays(shiftOf(clear.startsAt, clear.endsAt), unavailable, LONDON);
      });

      it('does not clash', () => {
        expect(clashDays).toEqual([]);
      });
    });
  });

  describe('when Susan is never Unavailable', () => {
    beforeEach(() => {
      clashDays = unavailableClashDays(shiftOf('2026-12-07T09:00:00Z', '2026-12-07T17:00:00Z'), NOTHING, LONDON);
    });

    it('gives no days', () => {
      expect(clashDays).toEqual([]);
    });
  });
});

describe('unavailableOn', () => {
  const holiday = { firstDate: '2026-12-08', lastDate: '2026-12-10' };
  const mornings = { days: 'monday_to_friday' as const, startsAt: null, endsAt: '12:00' };
  const tuesdays = { days: 'tuesday' as const, startsAt: null, endsAt: null };
  let onDay: ReturnType<typeof unavailableOn<typeof holiday, typeof mornings | typeof tuesdays>>;

  describe.each([
    {
      case: 'Monday 7th, a weekday morning',
      date: '2026-12-07',
      expected: { allDay: false, dates: [], everyWeek: [mornings] },
    },
    {
      case: 'Tuesday 8th, on holiday',
      date: '2026-12-08',
      expected: { allDay: true, dates: [holiday], everyWeek: [mornings, tuesdays] },
    },
    { case: 'Saturday 12th, a free weekend day', date: '2026-12-12', expected: null },
    {
      case: 'Tuesday 15th, every Tuesday',
      date: '2026-12-15',
      expected: { allDay: true, dates: [], everyWeek: [mornings, tuesdays] },
    },
  ])('when Susan has a holiday, weekday mornings and every Tuesday, on $case', ({ date, expected }) => {
    beforeEach(() => {
      onDay = unavailableOn(date, { dates: [holiday], everyWeek: [mornings, tuesdays] });
    });

    it(
      expected === null
        ? 'finds nothing'
        : `marks the day ${expected.allDay ? 'all day' : 'part day'} with its entries`,
      () => {
        expect(onDay).toEqual(expected);
      },
    );
  });
});

describe('unavailableClashesOf', () => {
  const mornings = { days: 'monday_to_friday' as const, startsAt: null, endsAt: '12:00' };
  const evenings = { days: 'monday' as const, startsAt: '18:00', endsAt: null };
  const lunches = { days: 'tuesday' as const, startsAt: '12:00', endsAt: '15:00' };
  const unavailable: StaffMemberUnavailable = {
    dates: [{ firstDate: '2026-12-09', lastDate: '2026-12-09' }],
    everyWeek: [mornings, evenings, lunches],
  };
  let clashes: UnavailableClash[];

  describe.each([
    {
      case: 'a Monday Shift from 08:30 to 15:00, in the morning',
      startsAt: '2026-12-07T08:30:00Z',
      endsAt: '2026-12-07T15:00:00Z',
      expected: [{ date: '2026-12-07', allDay: false, times: [{ startsAt: null, endsAt: '12:00' }] }],
    },
    {
      case: 'a Monday Shift from 09:00 to 20:00, in the morning and evening',
      startsAt: '2026-12-07T09:00:00Z',
      endsAt: '2026-12-07T20:00:00Z',
      expected: [
        {
          date: '2026-12-07',
          allDay: false,
          times: [
            { startsAt: null, endsAt: '12:00' },
            { startsAt: '18:00', endsAt: null },
          ],
        },
      ],
    },
    {
      case: 'a Tuesday Shift from 13:00 to 17:00, at lunch',
      startsAt: '2026-12-08T13:00:00Z',
      endsAt: '2026-12-08T17:00:00Z',
      expected: [{ date: '2026-12-08', allDay: false, times: [{ startsAt: '12:00', endsAt: '15:00' }] }],
    },
    {
      case: 'a Wednesday Shift from 13:00 to 17:00, on her dated day off',
      startsAt: '2026-12-09T13:00:00Z',
      endsAt: '2026-12-09T17:00:00Z',
      expected: [{ date: '2026-12-09', allDay: true, times: [] }],
    },
    {
      case: 'a Thursday Shift from 12:00 to 17:00, after the morning',
      startsAt: '2026-12-10T12:00:00Z',
      endsAt: '2026-12-10T17:00:00Z',
      expected: [],
    },
  ])('when Susan has $case', ({ startsAt, endsAt, expected }) => {
    beforeEach(() => {
      clashes = unavailableClashesOf(shiftOf(startsAt, endsAt), unavailable, LONDON);
    });

    it('gives each clashing day, all day or with the times that clash', () => {
      expect(clashes).toEqual(expected);
    });
  });
});
