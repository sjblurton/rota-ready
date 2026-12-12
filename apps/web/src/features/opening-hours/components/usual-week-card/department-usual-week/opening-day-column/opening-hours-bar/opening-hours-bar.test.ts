import { beforeEach, describe, expect, it } from 'vitest';
import { openingHoursBarSegments, type BarSegment } from './opening-hours-bar';

const HOUR_PERCENT = 100 / 21;

describe('openingHoursBarSegments', () => {
  let segments: BarSegment[];

  describe('when a day has lunch and dinner', () => {
    beforeEach(() => {
      segments = openingHoursBarSegments([
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '18:00', closesAt: '23:00' },
      ]);
    });

    it('places each period on the 06:00 to 03:00 scale', () => {
      expect(segments).toEqual([
        { leftPercent: expect.closeTo(6 * HOUR_PERCENT), widthPercent: expect.closeTo(3 * HOUR_PERCENT) },
        { leftPercent: expect.closeTo(12 * HOUR_PERCENT), widthPercent: expect.closeTo(5 * HOUR_PERCENT) },
      ]);
    });
  });

  describe('when a period runs past midnight', () => {
    beforeEach(() => {
      segments = openingHoursBarSegments([{ opensAt: '20:00', closesAt: '01:30' }]);
    });

    it('carries on past the midnight mark', () => {
      expect(segments).toEqual([
        { leftPercent: expect.closeTo(14 * HOUR_PERCENT), widthPercent: expect.closeTo(5.5 * HOUR_PERCENT) },
      ]);
    });
  });

  describe('when a period runs outside the scale at both ends', () => {
    beforeEach(() => {
      segments = openingHoursBarSegments([{ opensAt: '05:00', closesAt: '04:00' }]);
    });

    it('fills the whole bar', () => {
      expect(segments).toEqual([{ leftPercent: 0, widthPercent: 100 }]);
    });
  });

  describe('when a period is wholly before 06:00', () => {
    beforeEach(() => {
      segments = openingHoursBarSegments([{ opensAt: '03:00', closesAt: '05:00' }]);
    });

    it('draws nothing', () => {
      expect(segments).toEqual([]);
    });
  });
});
