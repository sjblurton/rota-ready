import { beforeEach, describe, expect, it } from 'vitest';
import {
  formatDate,
  formatPreviousShiftTimes,
  formatLocalDate,
  formatDayOfMonth,
  formatLongWeekday,
  formatLocalDateRange,
  formatShiftTimes,
  formatShortWeekday,
  formatShownShiftTimes,
  formatWeekRange,
  formatTime,
  shiftTimeParts,
  shownShiftTimeParts,
} from './date-time.js';

const london = { timeZone: 'Europe/London' };
const londonShown = { ...london, formatUntilClose: (startTime: string) => `${startTime} until close` };

describe('formatTime', () => {
  const summerEvening = new Date('2026-07-01T19:05:00Z');
  let formatted: string;

  describe('when given only a time zone', () => {
    beforeEach(() => {
      formatted = formatTime(summerEvening, london);
    });

    it('shows local time in en-GB on the 24-hour clock', () => {
      expect(formatted).toBe('20:05');
    });
  });

  describe('when given a different time zone', () => {
    beforeEach(() => {
      formatted = formatTime(summerEvening, { timeZone: 'America/New_York' });
    });

    it('shows the time in that zone', () => {
      expect(formatted).toBe('15:05');
    });
  });

  describe('when given a locale that defaults to a 12-hour clock', () => {
    beforeEach(() => {
      formatted = formatTime(summerEvening, { ...london, locale: 'en-US' });
    });

    it('still uses the 24-hour clock', () => {
      expect(formatted).toBe('20:05');
    });
  });

  describe('when the time is midnight', () => {
    beforeEach(() => {
      formatted = formatTime(new Date('2026-01-14T00:00:00Z'), london);
    });

    it('shows 00:00 rather than 24:00', () => {
      expect(formatted).toBe('00:00');
    });
  });
});

describe('formatDate', () => {
  let formatted: string;

  describe('when given only a time zone', () => {
    beforeEach(() => {
      formatted = formatDate(new Date('2026-03-29T09:00:00Z'), london);
    });

    it('shows the short weekday, day and month in en-GB', () => {
      expect(formatted).toBe('Sun 29 Mar');
    });
  });

  describe('when the instant falls on a different day in the given time zone', () => {
    beforeEach(() => {
      formatted = formatDate(new Date('2026-03-29T23:30:00Z'), {
        timeZone: 'Asia/Tokyo',
      });
    });

    it('shows the date in that zone', () => {
      expect(formatted).toBe('Mon 30 Mar');
    });
  });
});

describe('formatShiftTimes', () => {
  let formatted: string;

  describe('when the Shift starts and ends on the same day', () => {
    beforeEach(() => {
      formatted = formatShiftTimes(new Date('2026-07-01T08:00:00Z'), new Date('2026-07-01T16:00:00Z'), london);
    });

    it('shows the start and end times', () => {
      expect(formatted).toBe('09:00–17:00');
    });
  });

  describe('when the Shift is an Overnight Shift', () => {
    beforeEach(() => {
      formatted = formatShiftTimes(new Date('2026-07-05T19:00:00Z'), new Date('2026-07-06T01:00:00Z'), london);
    });

    it('marks the end as the next day', () => {
      expect(formatted).toBe('20:00–02:00 (+1)');
    });
  });

  describe('when the Shift crosses midnight in UTC but not in the given time zone', () => {
    beforeEach(() => {
      formatted = formatShiftTimes(new Date('2026-07-01T20:00:00Z'), new Date('2026-07-02T02:00:00Z'), {
        timeZone: 'America/New_York',
      });
    });

    it('does not mark the end as the next day', () => {
      expect(formatted).toBe('16:00–22:00');
    });
  });

  describe.each([
    {
      scenario: 'a Shift is on the last Sunday of March, after the clocks go forward',
      timeZone: 'Europe/London',
      startsAt: '2026-03-29T09:00:00Z',
      endsAt: '2026-03-29T16:00:00Z',
      expected: '10:00–17:00',
    },
    {
      scenario: 'a Shift spans the clocks going forward on the last Sunday of March',
      timeZone: 'Europe/London',
      startsAt: '2026-03-28T22:00:00Z',
      endsAt: '2026-03-29T05:00:00Z',
      expected: '22:00–06:00 (+1)',
    },
    {
      scenario: 'a Shift is on the last Sunday of October, after the clocks go back',
      timeZone: 'Europe/London',
      startsAt: '2026-10-25T10:00:00Z',
      endsAt: '2026-10-25T17:00:00Z',
      expected: '10:00–17:00',
    },
    {
      scenario: 'a Shift spans the clocks going back on the last Sunday of October',
      timeZone: 'Europe/London',
      startsAt: '2026-10-24T21:00:00Z',
      endsAt: '2026-10-25T06:00:00Z',
      expected: '22:00–06:00 (+1)',
    },
    {
      scenario: 'a Shift spans the clocks going forward on the last Sunday of March in Paris',
      timeZone: 'Europe/Paris',
      startsAt: '2026-03-28T21:00:00Z',
      endsAt: '2026-03-29T04:00:00Z',
      expected: '22:00–06:00 (+1)',
    },
    {
      scenario: 'a Shift spans the clocks going back on the last Sunday of October in Paris',
      timeZone: 'Europe/Paris',
      startsAt: '2026-10-24T20:00:00Z',
      endsAt: '2026-10-25T05:00:00Z',
      expected: '22:00–06:00 (+1)',
    },
  ])('when $scenario', ({ timeZone, startsAt, endsAt, expected }) => {
    beforeEach(() => {
      formatted = formatShiftTimes(new Date(startsAt), new Date(endsAt), { timeZone });
    });

    it(`shows ${expected} in ${timeZone} local time`, () => {
      expect(formatted).toBe(expected);
    });
  });
});

describe('shiftTimeParts', () => {
  let parts: ReturnType<typeof shiftTimeParts>;

  describe('when the Shift ends the next day in the Venue', () => {
    beforeEach(() => {
      parts = shiftTimeParts(new Date('2026-07-05T19:00:00Z'), new Date('2026-07-06T01:00:00Z'), london);
    });

    it('gives the start and the end separately, and the extra days', () => {
      expect(parts).toEqual({ start: '20:00', end: '02:00', extraDays: 1 });
    });
  });
});

describe('formatShortWeekday and formatDayOfMonth', () => {
  it('give the weekday and the day of the month on their own', () => {
    expect([formatShortWeekday('2026-11-16'), formatDayOfMonth('2026-11-16')]).toEqual(['Mon', '16']);
  });
});

describe('formatLongWeekday', () => {
  it('gives the weekday in full', () => {
    expect(formatLongWeekday('2026-11-18')).toBe('Wednesday');
  });
});

describe('formatShownShiftTimes', () => {
  const times = {
    startsAt: new Date('2026-07-01T17:00:00Z'),
    endsAt: new Date('2026-07-01T23:30:00Z'),
  };
  let formatted: string;

  describe('when the Shift ends at a set time', () => {
    beforeEach(() => {
      formatted = formatShownShiftTimes({ ...times, untilClose: false }, londonShown);
    });

    it('shows the start and end times', () => {
      expect(formatted).toBe('18:00–00:30 (+1)');
    });
  });

  describe('when the Shift is Until Close', () => {
    beforeEach(() => {
      formatted = formatShownShiftTimes({ ...times, untilClose: true }, londonShown);
    });

    it('shows the local start with the until close wording instead of the end', () => {
      expect(formatted).toBe('18:00 until close');
    });
  });
});

describe('formatPreviousShiftTimes', () => {
  const previous = {
    startsAt: new Date('2026-12-02T12:00:00Z'),
    endsAt: new Date('2026-12-02T18:00:00Z'),
    untilClose: false,
  };
  let formatted: string;

  describe('when the Shift is now later the same day', () => {
    beforeEach(() => {
      formatted = formatPreviousShiftTimes(previous, new Date('2026-12-02T13:00:00Z'), londonShown);
    });

    it('gives only the previous times', () => {
      expect(formatted).toBe('12:00–18:00');
    });
  });

  describe('when the Shift has moved to another day', () => {
    beforeEach(() => {
      formatted = formatPreviousShiftTimes(previous, new Date('2026-12-03T12:00:00Z'), londonShown);
    });

    it('gives the previous day as well as the times', () => {
      expect(formatted).toBe('Wed 2 Dec, 12:00–18:00');
    });
  });

  describe('when the Shift was Until Close and has moved to another day', () => {
    beforeEach(() => {
      formatted = formatPreviousShiftTimes(
        { ...previous, untilClose: true },
        new Date('2026-12-03T12:00:00Z'),
        londonShown,
      );
    });

    it('gives the previous day and start with the until close wording', () => {
      expect(formatted).toBe('Wed 2 Dec, 12:00 until close');
    });
  });

  describe('when the Shift moved across midnight in UTC but stays on the same day in the Venue', () => {
    beforeEach(() => {
      formatted = formatPreviousShiftTimes(
        {
          startsAt: new Date('2026-07-01T22:30:00Z'),
          endsAt: new Date('2026-07-02T02:00:00Z'),
          untilClose: false,
        },
        new Date('2026-07-01T21:30:00Z'),
        londonShown,
      );
    });

    it('gives only the previous times', () => {
      expect(formatted).toBe('23:30–03:00 (+1)');
    });
  });
});

describe('formatLocalDate', () => {
  let formatted: string;

  describe('when given a local date', () => {
    beforeEach(() => {
      formatted = formatLocalDate('2026-11-16');
    });

    it('shows the short weekday, day and month', () => {
      expect(formatted).toBe('Mon 16 Nov');
    });
  });

  describe('when asked for the year too', () => {
    beforeEach(() => {
      formatted = formatLocalDate('2026-11-16', { withYear: true });
    });

    it('adds the year', () => {
      expect(formatted).toBe('Mon, 16 Nov 2026');
    });
  });
});

describe('formatLocalDateRange', () => {
  const today = '2026-12-08';
  let formatted: { first: string; last: string };

  describe.each([
    {
      scenario: 'a date nine months ahead in the next year',
      firstDate: '2027-09-08',
      lastDate: '2027-09-08',
      expected: { first: 'Wed 8 Sept', last: 'Wed 8 Sept' },
    },
    {
      scenario: 'a date eleven months ahead in the next year',
      firstDate: '2027-11-08',
      lastDate: '2027-11-08',
      expected: { first: 'Mon, 8 Nov 2027', last: 'Mon, 8 Nov 2027' },
    },
    {
      scenario: 'a date later this year',
      firstDate: '2026-12-20',
      lastDate: '2026-12-20',
      expected: { first: 'Sun 20 Dec', last: 'Sun 20 Dec' },
    },
    {
      scenario: 'a range that starts within ten months and ends after them',
      firstDate: '2027-09-27',
      lastDate: '2027-10-12',
      expected: { first: 'Mon, 27 Sept 2027', last: 'Tue, 12 Oct 2027' },
    },
  ])('when given $scenario', ({ firstDate, lastDate, expected }) => {
    beforeEach(() => {
      formatted = formatLocalDateRange({ firstDate, lastDate }, { today });
    });

    it('shows the year only when an end is in a later year and more than ten months away', () => {
      expect(formatted).toEqual(expected);
    });
  });

  describe('when the date is more than ten months away but in the same year', () => {
    beforeEach(() => {
      formatted = formatLocalDateRange({ firstDate: '2027-12-20', lastDate: '2027-12-20' }, { today: '2027-01-05' });
    });

    it('leaves the year out', () => {
      expect(formatted).toEqual({ first: 'Mon 20 Dec', last: 'Mon 20 Dec' });
    });
  });
});

describe('formatWeekRange', () => {
  const today = '2026-12-24';
  let formatted: { first: string; last: string };

  describe.each([
    { scenario: 'a Week inside one month', weekStart: '2026-12-21', expected: { first: '21', last: '27 Dec' } },
    { scenario: 'a Week across a year', weekStart: '2026-12-28', expected: { first: '28 Dec', last: '3 Jan' } },
    { scenario: 'a Week across a month', weekStart: '2026-11-30', expected: { first: '30 Nov', last: '6 Dec' } },
    { scenario: 'a Week in an earlier year', weekStart: '2025-12-01', expected: { first: '1', last: '7 Dec 2025' } },
    {
      scenario: 'a Week more than ten months ahead',
      weekStart: '2027-11-08',
      expected: { first: '8', last: '14 Nov 2027' },
    },
  ])('when given $scenario', ({ weekStart, expected }) => {
    beforeEach(() => {
      formatted = formatWeekRange(weekStart, { today });
    });

    it('names the month and year only where they are needed', () => {
      expect(formatted).toEqual(expected);
    });
  });
});

describe('shownShiftTimeParts', () => {
  const overnight = { startsAt: new Date('2026-07-05T19:00:00Z'), endsAt: new Date('2026-07-06T01:00:00Z') };
  let parts: ReturnType<typeof shownShiftTimeParts>;

  describe('when the Shift ends the next day', () => {
    beforeEach(() => {
      parts = shownShiftTimeParts({ ...overnight, untilClose: false }, { ...london, close: 'close' });
    });

    it('gives the start and end times with no extra days', () => {
      expect(parts).toEqual({ start: '20:00', end: '02:00' });
    });
  });

  describe('when the Shift runs until close', () => {
    beforeEach(() => {
      parts = shownShiftTimeParts({ ...overnight, untilClose: true }, { ...london, close: 'close' });
    });

    it('gives the close word in place of the end time', () => {
      expect(parts).toEqual({ start: '20:00', end: 'close' });
    });
  });
});
