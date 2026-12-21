import { describe, expect, it } from 'vitest';
import { markOfHour, markOfMinutes, minutesToKeep, splitTime, type MarkOf } from './time-box-parts';

const nineToTenThirty: MarkOf = (time) => {
  if (['09:00', '09:15', '09:30', '09:45', '10:00', '10:15'].includes(time)) {
    return 'working';
  }
  return time.startsWith('22:') ? 'unavailable' : 'free';
};

describe('splitTime', () => {
  describe('when no time is chosen', () => {
    it('has no hour and minutes at 00', () => {
      expect(splitTime('')).toEqual({ hour: '', minutes: '00' });
    });
  });

  describe('when a time is chosen', () => {
    it('splits it into hour and minutes', () => {
      expect(splitTime('13:45')).toEqual({ hour: '13', minutes: '45' });
    });
  });
});

describe('markOfHour', () => {
  it.each([
    ['08', 'free'],
    ['09', 'working'],
    ['10', 'free'],
    ['22', 'unavailable'],
  ])('hour %s is %s', (hour, mark) => {
    expect(markOfHour(hour, nineToTenThirty)).toBe(mark);
  });

  it('is free when nothing is marked', () => {
    expect(markOfHour('09', undefined)).toBe('free');
  });
});

describe('markOfMinutes', () => {
  it('marks a quarter inside a part-taken hour', () => {
    expect(['00', '15', '30', '45'].map((minutes) => markOfMinutes('10', minutes, nineToTenThirty))).toEqual([
      'working',
      'working',
      'free',
      'free',
    ]);
  });
});

describe('markOfMinutes when no hour is chosen', () => {
  it('marks nothing, without asking for a time', () => {
    expect(markOfMinutes('', '00', () => 'working')).toBe('free');
  });
});

describe('minutesToKeep', () => {
  describe('when the minutes are free in the new hour', () => {
    it('keeps them', () => {
      expect(minutesToKeep({ hour: '10', minutes: '45', markOf: nineToTenThirty })).toBe('45');
    });
  });

  describe('when the minutes are taken in the new hour', () => {
    it('moves to the first free quarter', () => {
      expect(minutesToKeep({ hour: '10', minutes: '00', markOf: nineToTenThirty })).toBe('30');
    });
  });
});
