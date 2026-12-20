import { beforeEach, describe, expect, it } from 'vitest';
import { weekdayOf, type Weekday } from './opening-hours.js';

describe('weekdayOf', () => {
  let weekday: Weekday;

  describe('when the date is Boxing Day 2026', () => {
    beforeEach(() => {
      weekday = weekdayOf('2026-12-26');
    });

    it('is a Saturday', () => {
      expect(weekday).toBe(6);
    });
  });

  describe('when the date is a Monday', () => {
    beforeEach(() => {
      weekday = weekdayOf('2026-12-28');
    });

    it('is the first day of the week', () => {
      expect(weekday).toBe(1);
    });
  });
});
