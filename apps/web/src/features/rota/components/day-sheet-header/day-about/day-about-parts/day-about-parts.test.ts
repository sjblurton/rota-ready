import { describe, expect, it } from 'vitest';
import { dayAboutParts } from './day-about-parts';

const christmas = {
  date: '2026-12-25',
  isToday: false,
  isPast: false,
  isClosed: false,
  bankHolidayTitle: 'Christmas Day',
};

function specialDay(name: string | null, changedPeriods: { opensAt: string; closesAt: string }[] = []) {
  return { date: christmas.date, name, changedPeriods };
}

describe('when today is a closed Bank Holiday with a Special Day of the same name', () => {
  const parts = dayAboutParts({
    day: { ...christmas, isToday: true, isClosed: true },
    specialDay: specialDay('Christmas Day'),
  });

  it('says the name once, between Today and Closed', () => {
    expect(parts).toEqual([{ kind: 'today' }, { kind: 'bankHoliday', title: 'Christmas Day' }, { kind: 'closed' }]);
  });
});

describe("when a Bank Holiday's Special Day of the same name has its own times", () => {
  const periods = [{ opensAt: '12:00', closesAt: '15:00' }];
  const parts = dayAboutParts({ day: christmas, specialDay: specialDay('Christmas Day', periods) });

  it('keeps the Special Day for its times, without saying the name again', () => {
    expect(parts).toContainEqual({ kind: 'specialDay', name: null, changedPeriods: periods });
  });
});

describe('when a Bank Holiday has a Special Day with no name', () => {
  const parts = dayAboutParts({ day: christmas, specialDay: specialDay(null) });

  it('still says it is a Special Day', () => {
    expect(parts).toContainEqual({ kind: 'specialDay', name: null, changedPeriods: [] });
  });
});

describe('when nothing marks the day out', () => {
  const parts = dayAboutParts({ day: { ...christmas, bankHolidayTitle: null }, specialDay: undefined });

  it('says nothing', () => {
    expect(parts).toEqual([]);
  });
});
