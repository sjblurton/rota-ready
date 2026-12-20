import { Temporal } from 'temporal-polyfill';

export interface SpecialDayRule {
  date: string;
  periods: { opensAt: string; closesAt: string }[];
  repeatsEveryYear?: boolean;
  repeatsUntil?: string | null;
  followsBankHoliday?: FollowedBankHoliday | null;
}

export interface FollowedBankHoliday {
  title: string;
  dates: string[];
}

function monthDayOf(localDate: string): string {
  return localDate.slice(5);
}

export function yearlyDateIn(localDate: string, year: number): string | null {
  const { month, day } = Temporal.PlainDate.from(localDate);
  const inYear = Temporal.PlainDate.from({ year, month, day }, { overflow: 'constrain' });
  return inYear.day === day ? inYear.toString() : null;
}

type YearlyDatesFromArguments = { localDate: string; fromDate: string; count: number };

export function yearlyDatesFrom({ localDate, fromDate, count }: YearlyDatesFromArguments): string[] {
  const dates: string[] = [];
  for (let year = Temporal.PlainDate.from(fromDate).year; dates.length < count; year += 1) {
    const date = yearlyDateIn(localDate, year);
    if (date && date >= fromDate && date >= localDate) {
      dates.push(date);
    }
  }
  return dates;
}

const YEARS_TO_LOOK_AHEAD = 100;

function bankHolidayDatesFrom({ date, followsBankHoliday }: SpecialDayRule, fromDate: string): string[] {
  const dates = new Set([date, ...(followsBankHoliday?.dates ?? [])]);
  return [...dates].filter((repeatDate) => repeatDate >= fromDate && repeatDate >= date).toSorted();
}

export function repeatDatesFrom(specialDay: SpecialDayRule, fromDate: string, count: number): string[] {
  if (!specialDay.followsBankHoliday) {
    return yearlyDatesFrom({ localDate: specialDay.date, fromDate, count });
  }
  return bankHolidayDatesFrom(specialDay, fromDate).slice(0, count);
}

export function nextRepeatDate(specialDay: SpecialDayRule, fromDate: string, overriddenDates: string[] = []): string {
  return (
    repeatDatesFrom(specialDay, fromDate, YEARS_TO_LOOK_AHEAD).find((date) => !overriddenDates.includes(date)) ??
    specialDay.date
  );
}

export function lastDateOf({ date, repeatsEveryYear, repeatsUntil = null }: SpecialDayRule): string | null {
  if (!repeatsEveryYear) {
    return date;
  }
  return repeatsUntil;
}

function fallsOn(localDate: string, specialDay: SpecialDayRule): boolean {
  if (specialDay.followsBankHoliday) {
    return localDate === specialDay.date || specialDay.followsBankHoliday.dates.includes(localDate);
  }
  return monthDayOf(specialDay.date) === monthDayOf(localDate);
}

function repeatsOn(localDate: string, specialDay: SpecialDayRule): boolean {
  return (
    !!specialDay.repeatsEveryYear &&
    specialDay.date <= localDate &&
    fallsOn(localDate, specialDay) &&
    isOnOrBeforeLastDate(localDate, specialDay)
  );
}

export function specialDayOn<Rule extends SpecialDayRule>(localDate: string, specialDays: Rule[]): Rule | undefined {
  return (
    specialDays.find(({ date, repeatsEveryYear }) => !repeatsEveryYear && date === localDate) ??
    specialDays.find((specialDay) => !!specialDay.followsBankHoliday && repeatsOn(localDate, specialDay)) ??
    specialDays.find((specialDay) => repeatsOn(localDate, specialDay))
  );
}

function isOnOrBeforeLastDate(localDate: string, specialDay: SpecialDayRule): boolean {
  const lastDate = lastDateOf(specialDay);
  return lastDate === null || localDate <= lastDate;
}

function fallOnSameDay(a: SpecialDayRule, b: SpecialDayRule): boolean {
  if (a.followsBankHoliday && b.followsBankHoliday) {
    return a.followsBankHoliday.title === b.followsBankHoliday.title;
  }
  if (a.followsBankHoliday || b.followsBankHoliday) {
    return false;
  }
  return monthDayOf(a.date) === monthDayOf(b.date);
}

export function repeatsOnSameDay(a: SpecialDayRule, b: SpecialDayRule): boolean {
  return (
    !!a.repeatsEveryYear &&
    !!b.repeatsEveryYear &&
    fallOnSameDay(a, b) &&
    isOnOrBeforeLastDate(a.date, b) &&
    isOnOrBeforeLastDate(b.date, a)
  );
}
