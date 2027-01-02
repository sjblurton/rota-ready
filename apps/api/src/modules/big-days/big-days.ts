import {
  addDays,
  localDateOf,
  weekStartOf,
  zonedTimeToUtc,
  type BankHoliday,
  type BigDayKind,
  type DayWorked,
  type DepartmentDaysWorked,
  bigDayKind,
  dayWorkedState,
} from '@rota-ready/shared';

const PAST_BIG_DAYS_SHOWN = 6;
const YEARS_OF_FIXED_DAYS = 2;

const FIXED_BANK_HOLIDAYS = [
  { title: 'Christmas Day', monthDay: '12-25' },
  { title: 'Boxing Day', monthDay: '12-26' },
  { title: 'New Year’s Day', monthDay: '01-01' },
];

interface BigDay {
  kind: BigDayKind;
  title: string | null;
  date: string;
  isOnFixedDate: boolean;
}

interface ChosenBigDay extends BigDay {
  inThisWeek: boolean;
  lastTimeDate: string | null;
}

type ChooseDaysArguments = { weekStart: string; bankHolidays: BankHoliday[] };

export type ChosenDays = { bigDays: ChosenBigDay[] };

function daysOnFixedDates(year: number): BigDay[] {
  return [
    { kind: bigDayKind.christmas_eve, title: null, date: `${year}-12-24`, isOnFixedDate: true },
    { kind: bigDayKind.new_years_eve, title: null, date: `${year}-12-31`, isOnFixedDate: true },
    ...FIXED_BANK_HOLIDAYS.map(({ title, monthDay }) => ({
      kind: bigDayKind.bank_holiday,
      title,
      date: `${year}-${monthDay}`,
      isOnFixedDate: true,
    })),
  ];
}

function isCoveredByFixedDate({ title, date }: BankHoliday) {
  return FIXED_BANK_HOLIDAYS.some((fixed) => fixed.title === title && date.endsWith(fixed.monthDay));
}

function movableBankHolidays(bankHolidays: BankHoliday[]): BigDay[] {
  return bankHolidays
    .filter((bankHoliday) => !isCoveredByFixedDate(bankHoliday))
    .map(({ title, date }) => ({ kind: bigDayKind.bank_holiday, title, date, isOnFixedDate: false }));
}

function yearOf(localDate: string) {
  return Number(localDate.slice(0, 4));
}

function aYearBefore(localDate: string) {
  return `${yearOf(localDate) - 1}${localDate.slice(4)}`;
}

function lastTimeDateOf(bigDay: BigDay, all: BigDay[]) {
  if (bigDay.isOnFixedDate) {
    return aYearBefore(bigDay.date);
  }
  const sameTitleLastYear = all.find(
    ({ isOnFixedDate, title, date }) =>
      !isOnFixedDate && title === bigDay.title && yearOf(date) === yearOf(bigDay.date) - 1,
  );
  return sameTitleLastYear?.date ?? null;
}

export function chooseDays({ weekStart, bankHolidays }: ChooseDaysArguments): ChosenDays {
  const lastDayOfWeek = addDays(weekStart, 6);
  const year = yearOf(lastDayOfWeek);
  const all: BigDay[] = [
    ...movableBankHolidays(bankHolidays),
    ...Array.from({ length: YEARS_OF_FIXED_DAYS + 1 }, (_, back) => daysOnFixedDates(year - back)).flat(),
  ].toSorted((a, b) => a.date.localeCompare(b.date));
  const inThisWeek = all.filter(({ date }) => date >= weekStart && date <= lastDayOfWeek);
  const before = all.filter(({ date }) => date < weekStart).slice(-PAST_BIG_DAYS_SHOWN);
  return {
    bigDays: [
      ...inThisWeek.map((bigDay) => ({ ...bigDay, inThisWeek: true, lastTimeDate: lastTimeDateOf(bigDay, all) })),
      ...before.toReversed().map((bigDay) => ({ ...bigDay, inThisWeek: false, lastTimeDate: bigDay.date })),
    ],
  };
}

function datesToLookUp({ bigDays }: ChosenDays) {
  return bigDays.flatMap(({ lastTimeDate }) => lastTimeDate ?? []).toSorted();
}

type WhatWeKnowOfArguments = {
  timeZone: string;
  today: string;
  shiftStarts: Date[];
  publishedWeeksListing: string[];
};

export function whatWeKnowOf({ timeZone, today, shiftStarts, publishedWeeksListing }: WhatWeKnowOfArguments) {
  const workedDates = new Set(shiftStarts.map((startsAt) => localDateOf(startsAt, timeZone)));
  const listedWeeks = new Set(publishedWeeksListing);
  return function dayWorked(date: string): DayWorked {
    if (workedDates.has(date)) {
      return { date, state: date >= today ? dayWorkedState.working : dayWorkedState.worked };
    }
    const weekStart = weekStartOf(zonedTimeToUtc({ localDate: date, time: '12:00', timeZone }), timeZone);
    return { date, state: listedWeeks.has(weekStart) ? dayWorkedState.off : dayWorkedState.no_record };
  };
}

type BigDaysOfArguments = { chosen: ChosenDays; dayWorked: (date: string) => DayWorked };

export function bigDaysOf({ chosen, dayWorked }: BigDaysOfArguments): DepartmentDaysWorked['bigDays'] {
  return chosen.bigDays.map(({ kind, title, date, inThisWeek, lastTimeDate }) => ({
    kind,
    title,
    date,
    inThisWeek,
    lastTime: lastTimeDate ? dayWorked(lastTimeDate) : { date: aYearBefore(date), state: dayWorkedState.no_record },
  }));
}

type RangeToLookUpArguments = { chosen: ChosenDays; timeZone: string };

export function hasDatesToLookUp(chosen: ChosenDays) {
  return datesToLookUp(chosen).length > 0;
}

export function rangeToLookUp({ chosen, timeZone }: RangeToLookUpArguments) {
  const dates = datesToLookUp(chosen);
  const first = dates[0] ?? '';
  const last = dates.at(-1) ?? first;
  const weekOf = (date: string) => weekStartOf(zonedTimeToUtc({ localDate: date, time: '12:00', timeZone }), timeZone);
  return {
    weeks: { from: weekOf(first), to: weekOf(last) },
    startingBetween: {
      from: zonedTimeToUtc({ localDate: first, time: '00:00', timeZone }),
      to: zonedTimeToUtc({ localDate: addDays(last, 1), time: '00:00', timeZone }),
    },
  };
}
