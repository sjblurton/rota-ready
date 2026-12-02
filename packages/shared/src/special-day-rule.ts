import { Temporal } from 'temporal-polyfill';

export interface SpecialDayRule {
  date: string;
  periods: { opensAt: string; closesAt: string }[];
  repeatsEveryYear?: boolean;
  repeatsUntil?: string | null;
}

function monthDayOf(localDate: string): string {
  return localDate.slice(5);
}

export function yearlyDateIn(localDate: string, year: number): string | null {
  const { month, day } = Temporal.PlainDate.from(localDate);
  const inYear = Temporal.PlainDate.from({ year, month, day }, { overflow: 'constrain' });
  return inYear.day === day ? inYear.toString() : null;
}

export function yearlyDatesFrom(localDate: string, fromDate: string, count: number): string[] {
  const dates: string[] = [];
  for (let year = Temporal.PlainDate.from(fromDate).year; dates.length < count; year += 1) {
    const date = yearlyDateIn(localDate, year);
    if (date && date >= fromDate && date >= localDate) dates.push(date);
  }
  return dates;
}

const YEARS_TO_LOOK_AHEAD = 100;

export function nextYearlyDate(localDate: string, fromDate: string, overriddenDates: string[] = []): string {
  return (
    yearlyDatesFrom(localDate, fromDate, YEARS_TO_LOOK_AHEAD).find((date) => !overriddenDates.includes(date)) ??
    localDate
  );
}

export function lastDateOf({ date, repeatsEveryYear, repeatsUntil }: SpecialDayRule): string | null {
  if (!repeatsEveryYear) return date;
  return repeatsUntil ?? null;
}

function repeatsOn(localDate: string, specialDay: SpecialDayRule): boolean {
  return (
    !!specialDay.repeatsEveryYear &&
    specialDay.date <= localDate &&
    monthDayOf(specialDay.date) === monthDayOf(localDate) &&
    isOnOrBeforeLastDate(localDate, specialDay)
  );
}

export function specialDayOn<Rule extends SpecialDayRule>(localDate: string, specialDays: Rule[]): Rule | undefined {
  return (
    specialDays.find(({ date, repeatsEveryYear }) => !repeatsEveryYear && date === localDate) ??
    specialDays.find((specialDay) => repeatsOn(localDate, specialDay))
  );
}

function isOnOrBeforeLastDate(localDate: string, specialDay: SpecialDayRule): boolean {
  const lastDate = lastDateOf(specialDay);
  return lastDate === null || localDate <= lastDate;
}

export function repeatsOnSameDay(a: SpecialDayRule, b: SpecialDayRule): boolean {
  return (
    !!a.repeatsEveryYear &&
    !!b.repeatsEveryYear &&
    monthDayOf(a.date) === monthDayOf(b.date) &&
    isOnOrBeforeLastDate(a.date, b) &&
    isOnOrBeforeLastDate(b.date, a)
  );
}
