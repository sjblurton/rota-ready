import { beforeEach, describe, expect, it } from 'vitest';
import {
  nextRepeatDate,
  repeatsOnSameDay,
  specialDayOn,
  yearlyDatesFrom,
  type SpecialDayRule,
} from './special-day-rule.js';

const CLOSED = { date: '2026-12-25', periods: [], repeatsEveryYear: true };
const OPEN_IN_2027 = { date: '2027-12-25', periods: [{ opensAt: '12:00', closesAt: '16:00' }] };

describe('specialDayOn', () => {
  let found: SpecialDayRule | undefined;

  describe('when Christmas Day is closed every year from 2026 and open 12:00–16:00 in 2027 only', () => {
    const specialDays: SpecialDayRule[] = [CLOSED, OPEN_IN_2027];

    describe.each([
      { date: '2026-12-25', year: 'its first year' },
      { date: '2030-12-25', year: 'a later year' },
    ])('when the date is Christmas Day in $year', ({ date }) => {
      beforeEach(() => {
        found = specialDayOn(date, specialDays);
      });

      it('finds the repeating Special Day', () => {
        expect(found).toBe(CLOSED);
      });
    });

    describe('when the date is Christmas Day 2027', () => {
      beforeEach(() => {
        found = specialDayOn('2027-12-25', specialDays);
      });

      it('finds the one-off Special Day, which wins over the repeating one', () => {
        expect(found).toBe(OPEN_IN_2027);
      });
    });

    describe.each([
      { date: '2025-12-25', scenario: 'Christmas Day before it started repeating' },
      { date: '2026-12-24', scenario: 'Christmas Eve' },
    ])('when the date is $scenario', ({ date }) => {
      beforeEach(() => {
        found = specialDayOn(date, specialDays);
      });

      it('finds none', () => {
        expect(found).toBeUndefined();
      });
    });
  });

  describe('when Christmas Day repeated until the end of 2027', () => {
    const specialDays: SpecialDayRule[] = [{ ...CLOSED, repeatsUntil: '2027-12-31' }];

    describe('when the date is Christmas Day 2027', () => {
      beforeEach(() => {
        found = specialDayOn('2027-12-25', specialDays);
      });

      it('finds it', () => {
        expect(found).toBe(specialDays[0]);
      });
    });

    describe('when the date is Christmas Day 2028', () => {
      beforeEach(() => {
        found = specialDayOn('2028-12-25', specialDays);
      });

      it('finds none', () => {
        expect(found).toBeUndefined();
      });
    });
  });

  describe('when Christmas Day 2026 is closed once, without repeating', () => {
    beforeEach(() => {
      found = specialDayOn('2027-12-25', [{ date: '2026-12-25', periods: [] }]);
    });

    it('finds none the year after', () => {
      expect(found).toBeUndefined();
    });
  });
});

describe('yearlyDatesFrom', () => {
  let dates: string[];

  describe('when a date repeats from 25 December 2026, looking from 1 June 2027', () => {
    beforeEach(() => {
      dates = yearlyDatesFrom({ localDate: '2026-12-25', fromDate: '2027-06-01', count: 3 });
    });

    it('lists the next three Christmas Days', () => {
      expect(dates).toEqual(['2027-12-25', '2028-12-25', '2029-12-25']);
    });
  });

  describe('when a date repeats from 29 February 2028', () => {
    beforeEach(() => {
      dates = yearlyDatesFrom({ localDate: '2028-02-29', fromDate: '2028-02-29', count: 3 });
    });

    it('lists only leap years', () => {
      expect(dates).toEqual(['2028-02-29', '2032-02-29', '2036-02-29']);
    });
  });
});

describe('nextRepeatDate', () => {
  describe.each([
    { from: '2026-12-02', expected: '2026-12-25', scenario: 'before its first date' },
    { from: '2026-12-25', expected: '2026-12-25', scenario: 'on its first date' },
    { from: '2026-12-26', expected: '2027-12-25', scenario: 'the day after' },
  ])('when Christmas Day 2026 repeats and today is $scenario', ({ from, expected }) => {
    let date: string;

    beforeEach(() => {
      date = nextRepeatDate({ date: '2026-12-25', periods: [] }, from);
    });

    it(`is ${expected}`, () => {
      expect(date).toBe(expected);
    });
  });
});

describe('nextRepeatDate, when this year has its own one-off Special Day', () => {
  let date: string;

  beforeEach(() => {
    date = nextRepeatDate({ date: '2025-12-25', periods: [] }, '2026-12-02', ['2026-12-25']);
  });

  it('skips to next year', () => {
    expect(date).toBe('2027-12-25');
  });
});

describe('a Special Day that follows Easter Monday every year from 2026', () => {
  const EASTER_MONDAYS = ['2026-04-06', '2027-03-29', '2028-04-17'];
  const followsEasterMonday: SpecialDayRule = {
    date: '2026-04-06',
    periods: [],
    repeatsEveryYear: true,
    followsBankHoliday: { title: 'Easter Monday', dates: EASTER_MONDAYS },
  };
  const sixthOfAprilEveryYear: SpecialDayRule = {
    date: '2026-04-06',
    periods: [{ opensAt: '12:00', closesAt: '16:00' }],
    repeatsEveryYear: true,
  };
  let found: SpecialDayRule | undefined;

  describe.each([
    { date: '2026-04-06', year: 'its first year' },
    { date: '2027-03-29', year: '2027' },
  ])('when the date is Easter Monday in $year', ({ date }) => {
    beforeEach(() => {
      found = specialDayOn(date, [followsEasterMonday]);
    });

    it('finds it', () => {
      expect(found).toBe(followsEasterMonday);
    });
  });

  describe.each([
    { date: '2027-04-06', scenario: '6 April 2027, the same date a year on' },
    { date: '2025-04-21', scenario: 'Easter Monday 2025, before it started' },
  ])('when the date is $scenario', ({ date }) => {
    beforeEach(() => {
      found = specialDayOn(date, [followsEasterMonday]);
    });

    it('finds none', () => {
      expect(found).toBeUndefined();
    });
  });

  describe('when it stopped repeating at the end of 2027', () => {
    beforeEach(() => {
      found = specialDayOn('2028-04-17', [{ ...followsEasterMonday, repeatsUntil: '2027-12-31' }]);
    });

    it('finds none on Easter Monday 2028', () => {
      expect(found).toBeUndefined();
    });
  });

  describe('when 6 April also repeats every year, and Easter Monday falls on it', () => {
    beforeEach(() => {
      found = specialDayOn('2026-04-06', [sixthOfAprilEveryYear, followsEasterMonday]);
    });

    it('finds the one that follows Easter Monday', () => {
      expect(found).toBe(followsEasterMonday);
    });
  });

  describe('when 2027 has its own one-off Special Day on Easter Monday', () => {
    const oneOff = { date: '2027-03-29', periods: [{ opensAt: '10:00', closesAt: '14:00' }] };

    beforeEach(() => {
      found = specialDayOn('2027-03-29', [followsEasterMonday, oneOff]);
    });

    it('finds the one-off', () => {
      expect(found).toBe(oneOff);
    });
  });

  describe('nextRepeatDate, looking from 7 April 2026', () => {
    let date: string;

    beforeEach(() => {
      date = nextRepeatDate(followsEasterMonday, '2026-04-07');
    });

    it('is Easter Monday 2027, not 6 April', () => {
      expect(date).toBe('2027-03-29');
    });
  });

  describe('repeatsOnSameDay', () => {
    describe.each([
      {
        other: { ...followsEasterMonday, date: '2027-03-29' },
        scenario: 'another Special Day follows Easter Monday from 2027',
        expected: true,
      },
      {
        other: { ...followsEasterMonday, followsBankHoliday: { title: 'Good Friday', dates: ['2026-04-03'] } },
        scenario: 'another Special Day follows Good Friday',
        expected: false,
      },
      { other: sixthOfAprilEveryYear, scenario: '6 April repeats every year', expected: false },
    ])('when $scenario', ({ other, expected }) => {
      let doesClash: boolean;

      beforeEach(() => {
        doesClash = repeatsOnSameDay(followsEasterMonday, other);
      });

      it(`is ${String(expected)}`, () => {
        expect(doesClash).toBe(expected);
      });
    });
  });
});
