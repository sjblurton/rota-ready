import { describe, expect, it, beforeEach } from 'vitest';
import { chooseDays } from './big-days.js';

const coronation = 'Bank holiday for the coronation of King Charles III';
const newYearsDay = 'New Year’s Day';

const BANK_HOLIDAYS = [
  { title: coronation, date: '2023-05-08' },
  { title: 'Christmas Day', date: '2026-12-25' },
  { title: 'Boxing Day', date: '2026-12-28' },
  { title: newYearsDay, date: '2027-01-01' },
  { title: 'Christmas Day', date: '2027-12-27' },
  { title: 'Boxing Day', date: '2027-12-28' },
  { title: newYearsDay, date: '2028-01-03' },
  { title: 'Christmas Day', date: '2028-12-25' },
  { title: 'Boxing Day', date: '2028-12-26' },
  { title: newYearsDay, date: '2029-01-01' },
];

const daysIn = (weekStart: string) =>
  chooseDays({ weekStart, bankHolidays: BANK_HOLIDAYS })
    .bigDays.filter(({ inThisWeek }) => inThisWeek)
    .map(({ title, kind, date, lastTimeDate }) => [title ?? kind, date, lastTimeDate]);

describe('when the Week has a Bank Holiday that no day a year before is named for', () => {
  let days: ReturnType<typeof daysIn>;

  beforeEach(() => {
    days = daysIn('2023-05-08');
  });

  it('has no last time', () => {
    expect(days).toEqual([[coronation, '2023-05-08', null]]);
  });
});

describe.each([
  {
    situation: 'Christmas Day falls on a Saturday, in 2027',
    weekStart: '2027-12-20',
    days: [
      ['christmas_eve', '2027-12-24', '2026-12-24'],
      ['Christmas Day', '2027-12-25', '2026-12-25'],
      ['Boxing Day', '2027-12-26', '2026-12-26'],
    ],
  },
  {
    situation: 'Bank Holidays have moved off that weekend, and New Year’s Day 2028 is a Saturday',
    weekStart: '2027-12-27',
    days: [
      ['Christmas Day', '2027-12-27', null],
      ['Boxing Day', '2027-12-28', '2026-12-28'],
      ['new_years_eve', '2027-12-31', '2026-12-31'],
      [newYearsDay, '2028-01-01', '2027-01-01'],
    ],
  },
  {
    situation: 'New Year’s Day has moved and had not the year before',
    weekStart: '2028-01-03',
    days: [[newYearsDay, '2028-01-03', null]],
  },
  {
    situation: '2028 looks back at a Christmas on a weekend',
    weekStart: '2028-12-25',
    days: [
      ['Christmas Day', '2028-12-25', '2027-12-25'],
      ['Boxing Day', '2028-12-26', '2027-12-26'],
      ['new_years_eve', '2028-12-31', '2027-12-31'],
    ],
  },
  {
    situation: '2029 looks back at New Year’s Day on a Saturday',
    weekStart: '2029-01-01',
    days: [[newYearsDay, '2029-01-01', '2028-01-01']],
  },
  {
    situation: '2026 has Boxing Day on a Saturday',
    weekStart: '2026-12-21',
    days: [
      ['christmas_eve', '2026-12-24', '2025-12-24'],
      ['Christmas Day', '2026-12-25', '2025-12-25'],
      ['Boxing Day', '2026-12-26', '2025-12-26'],
    ],
  },
])('when $situation', ({ weekStart, days }) => {
  it('looks back at the right day for each', () => {
    expect(daysIn(weekStart)).toEqual(days);
  });
});
