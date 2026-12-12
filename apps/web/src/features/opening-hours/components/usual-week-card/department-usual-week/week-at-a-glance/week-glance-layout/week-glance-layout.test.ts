import { type OpeningHours, type OpeningPeriod } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { weekGlance, type WeekGlance } from './week-glance-layout';

function weekWith(mondayPeriods: OpeningPeriod[], wednesdayPeriods: OpeningPeriod[] = []): OpeningHours {
  return {
    days: [
      { weekday: 1, periods: mondayPeriods },
      { weekday: 2, periods: [] },
      { weekday: 3, periods: wednesdayPeriods },
      { weekday: 4, periods: [] },
      { weekday: 5, periods: [] },
      { weekday: 6, periods: [] },
      { weekday: 7, periods: [] },
    ],
  };
}

describe('weekGlance', () => {
  let glance: WeekGlance;

  describe('when Monday has lunch and a dinner past midnight, with 45 minutes of Close-down Time', () => {
    const HOUR_PERCENT = 100 / 14;

    beforeEach(() => {
      glance = weekGlance(
        weekWith([
          { opensAt: '18:00', closesAt: '01:00' },
          { opensAt: '12:00', closesAt: '15:00' },
        ]),
        45,
      );
    });

    it('runs the scale from the first opening hour to the hour after the last Close-down Time ends', () => {
      expect(glance.ticks.map(({ time }) => time)).toEqual(['12:00', '18:00', '00:00']);
    });

    it('marks midnight on the scale', () => {
      expect(glance.ticks.filter(({ isMidnight }) => isMidnight)).toEqual([
        { time: '00:00', leftPercent: expect.closeTo(12 * HOUR_PERCENT), isMidnight: true },
      ]);
    });

    it('places each period in time order, each followed by its Close-down Time', () => {
      expect(glance.days[0]?.segments).toEqual([
        { kind: 'open', leftPercent: 0, widthPercent: expect.closeTo(3 * HOUR_PERCENT) },
        {
          kind: 'closeDown',
          leftPercent: expect.closeTo(3 * HOUR_PERCENT),
          widthPercent: expect.closeTo(0.75 * HOUR_PERCENT),
        },
        { kind: 'open', leftPercent: expect.closeTo(6 * HOUR_PERCENT), widthPercent: expect.closeTo(7 * HOUR_PERCENT) },
        {
          kind: 'closeDown',
          leftPercent: expect.closeTo(13 * HOUR_PERCENT),
          widthPercent: expect.closeTo(0.75 * HOUR_PERCENT),
        },
      ]);
    });

    it('says only the dinner closes the next day, with each length', () => {
      expect(glance.days[0]?.periods).toEqual([
        { opensAt: '12:00', closesAt: '15:00', closesNextDay: false, lengthMinutes: 180 },
        { opensAt: '18:00', closesAt: '01:00', closesNextDay: true, lengthMinutes: 420 },
      ]);
    });

    it('draws nothing on a closed day', () => {
      expect(glance.days[1]).toEqual({ weekday: 2, periods: [], segments: [] });
    });
  });

  describe('when Wednesday is open 23 hours', () => {
    beforeEach(() => {
      glance = weekGlance(
        weekWith([{ opensAt: '12:00', closesAt: '15:00' }], [{ opensAt: '12:00', closesAt: '11:00' }]),
        60,
      );
    });

    it('stretches the scale to the next day, a tick every six hours', () => {
      expect(glance.ticks.map(({ time }) => time)).toEqual(['12:00', '18:00', '00:00', '06:00', '12:00']);
    });

    it('fills the scale with the 23 hours and its Close-down Time', () => {
      expect(glance.days[2]?.segments).toEqual([
        { kind: 'open', leftPercent: 0, widthPercent: expect.closeTo((23 / 24) * 100) },
        {
          kind: 'closeDown',
          leftPercent: expect.closeTo((23 / 24) * 100),
          widthPercent: expect.closeTo((1 / 24) * 100),
        },
      ]);
    });
  });

  describe('when a Close-down Time would run into the next period', () => {
    beforeEach(() => {
      glance = weekGlance(
        weekWith([
          { opensAt: '12:00', closesAt: '15:00' },
          { opensAt: '15:30', closesAt: '18:00' },
        ]),
        60,
      );
    });

    it('stops it where the next period opens', () => {
      expect(glance.days[0]?.segments[1]).toEqual({
        kind: 'closeDown',
        leftPercent: expect.closeTo((3 / 7) * 100),
        widthPercent: expect.closeTo((0.5 / 7) * 100),
      });
    });
  });

  describe('when there is no Close-down Time', () => {
    beforeEach(() => {
      glance = weekGlance(weekWith([{ opensAt: '09:00', closesAt: '17:00' }]), 0);
    });

    it('draws only the period', () => {
      expect(glance.days[0]?.segments.map(({ kind }) => kind)).toEqual(['open']);
    });
  });

  describe('when every day is closed', () => {
    beforeEach(() => {
      glance = weekGlance(weekWith([]), 60);
    });

    it('shows 06:00 to midnight', () => {
      expect(glance.ticks.map(({ time }) => time)).toEqual(['06:00', '12:00', '18:00', '00:00']);
    });
  });
});
