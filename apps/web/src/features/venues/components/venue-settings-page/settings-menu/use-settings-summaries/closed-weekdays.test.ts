import { WEEKDAYS, type OpeningHours } from '@rota-ready/shared';
import { describe, expect, it } from 'vitest';
import { closedWeekdays } from './closed-weekdays';

function hoursClosedOn(closed: number[]): OpeningHours {
  return {
    days: WEEKDAYS.map((weekday) => ({
      weekday,
      periods: closed.includes(weekday) ? [] : [{ opensAt: '09:00', closesAt: '17:00' }],
    })),
  };
}

describe('when Monday and Sunday have no Opening Hours', () => {
  it('lists Monday and Sunday', () => {
    expect(closedWeekdays(hoursClosedOn([1, 7]))).toEqual([1, 7]);
  });
});

describe('when every day has Opening Hours', () => {
  it('lists nothing', () => {
    expect(closedWeekdays(hoursClosedOn([]))).toEqual([]);
  });
});
