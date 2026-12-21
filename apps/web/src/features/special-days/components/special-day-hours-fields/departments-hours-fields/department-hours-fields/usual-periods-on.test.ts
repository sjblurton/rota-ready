import type { OpeningHours } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { usualPeriodsOn } from './usual-periods-on';

describe('usualPeriodsOn', () => {
  let openingHours: OpeningHours;
  let date: string;

  beforeEach(() => {
    openingHours = {
      days: [
        { weekday: 1, periods: [{ opensAt: '09:00', closesAt: '17:00' }] },
        { weekday: 2, periods: [] },
      ],
    };
  });

  describe('when the date is not a full date yet', () => {
    beforeEach(() => {
      date = '2026-1';
    });

    it('has no usual periods', () => {
      expect(usualPeriodsOn(openingHours, date)).toBeNull();
    });
  });

  describe('when the date falls on a day with opening hours', () => {
    beforeEach(() => {
      date = '2026-12-21';
    });

    it('gives that weekday’s periods', () => {
      expect(usualPeriodsOn(openingHours, date)).toEqual([{ opensAt: '09:00', closesAt: '17:00' }]);
    });
  });

  describe('when the date falls on a closed weekday', () => {
    beforeEach(() => {
      date = '2026-12-22';
    });

    it('gives no periods', () => {
      expect(usualPeriodsOn(openingHours, date)).toEqual([]);
    });
  });
});
