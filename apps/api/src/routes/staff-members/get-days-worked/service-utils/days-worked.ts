import {
  addDays,
  localDateOf,
  weekStartOf,
  zonedTimeToUtc,
  type BankHoliday,
  type BigDayKind,
  type DayWorked,
  type DaysWorked,
  bigDayKind,
  dayWorkedState,
} from '@rota-ready/shared';

const WEEKENDS_SHOWN = 5;
const WEEKENDS_COUNTED = 4;
const SATURDAY = 5;
const PAST_BIG_DAYS_SHOWN = 6;
const YEARS_OF_EVES = 2;

interface BigDay {
  kind: BigDayKind;
  title: string | null;
  date: string;
}

interface ChosenBigDay extends BigDay {
  inThisWeek: boolean;
  lastTimeDate: string;
}

type ChooseDaysArguments = { weekStart: string; bankHolidays: BankHoliday[] };

type ChosenDays = { weekends: string[]; bigDays: ChosenBigDay[] };

function eves(year: number): BigDay[] {
  return [
    { kind: bigDayKind.christmas_eve, title: null, date: `${year}-12-24` },
    { kind: bigDayKind.new_years_eve, title: null, date: `${year}-12-31` },
  ];
}

function yearOf(localDate: string) {
  return Number(localDate.slice(0, 4));
}

function aYearBefore(localDate: string) {
  return `${yearOf(localDate) - 1}${localDate.slice(4)}`;
}

function lastTimeDateOf(bigDay: BigDay, all: BigDay[]) {
  const sameDayLastYear = aYearBefore(bigDay.date);
  const sameTitleLastYear = all.find(
    ({ kind, title, date }) =>
      kind === bigDay.kind && title === bigDay.title && yearOf(date) === yearOf(bigDay.date) - 1,
  );
  return sameTitleLastYear?.date ?? sameDayLastYear;
}

export function chooseDays({ weekStart, bankHolidays }: ChooseDaysArguments): ChosenDays {
  const lastDayOfWeek = addDays(weekStart, 6);
  const year = yearOf(lastDayOfWeek);
  const all: BigDay[] = [
    ...bankHolidays.map(({ title, date }): BigDay => ({ kind: bigDayKind.bank_holiday, title, date })),
    ...Array.from({ length: YEARS_OF_EVES + 1 }, (_, back) => eves(year - back)).flat(),
  ].toSorted((a, b) => a.date.localeCompare(b.date));
  const inThisWeek = all.filter(({ date }) => date >= weekStart && date <= lastDayOfWeek);
  const before = all.filter(({ date }) => date < weekStart).slice(-PAST_BIG_DAYS_SHOWN);
  return {
    weekends: Array.from({ length: WEEKENDS_SHOWN }, (_, back) => addDays(weekStart, SATURDAY - 7 * back)),
    bigDays: [
      ...inThisWeek.map((bigDay) => ({ ...bigDay, inThisWeek: true, lastTimeDate: lastTimeDateOf(bigDay, all) })),
      ...before.toReversed().map((bigDay) => ({ ...bigDay, inThisWeek: false, lastTimeDate: bigDay.date })),
    ],
  };
}

function datesToLookUp({ weekends, bigDays }: ChosenDays) {
  return [
    ...weekends.flatMap((saturday) => [saturday, addDays(saturday, 1)]),
    ...bigDays.map((day) => day.lastTimeDate),
  ].toSorted();
}

type WhatWeKnowAbout = {
  timeZone: string;
  today: string;
  shiftStarts: Date[];
  publishedWeeksListing: string[];
};

export function whatWeKnowOf({ timeZone, today, shiftStarts, publishedWeeksListing }: WhatWeKnowAbout) {
  const workedDates = new Set(shiftStarts.map((startsAt) => localDateOf(startsAt, timeZone)));
  const listedWeeks = new Set(publishedWeeksListing);
  return function dayWorked(date: string): DayWorked {
    if (workedDates.has(date)) {
      return { date, state: date >= today ? 'working' : 'worked' };
    }
    const weekStart = weekStartOf(zonedTimeToUtc({ localDate: date, time: '12:00', timeZone }), timeZone);
    return { date, state: listedWeeks.has(weekStart) ? 'off' : 'no_record' };
  };
}

type DaysWorkedOfArguments = { chosen: ChosenDays; dayWorked: (date: string) => DayWorked };

export function daysWorkedOf({ chosen, dayWorked }: DaysWorkedOfArguments): DaysWorked {
  const weekends = chosen.weekends.map((saturday) => ({
    saturday: dayWorked(saturday),
    sunday: dayWorked(addDays(saturday, 1)),
  }));
  const counted = weekends.slice(1, 1 + WEEKENDS_COUNTED).flatMap(({ saturday, sunday }) => [saturday, sunday]);
  const recorded = counted.filter(({ state }) => state !== dayWorkedState.no_record);
  return {
    weekends,
    lastWeekendDays: {
      worked: recorded.filter(({ state }) => state !== dayWorkedState.off).length,
      recorded: recorded.length,
    },
    bigDays: chosen.bigDays.map(({ kind, title, date, inThisWeek, lastTimeDate }) => ({
      kind,
      title,
      date,
      inThisWeek,
      lastTime: dayWorked(lastTimeDate),
    })),
  };
}

type RangeToLookUpArguments = { chosen: ChosenDays; timeZone: string };

export function rangeToLookUp({ chosen, timeZone }: RangeToLookUpArguments) {
  const dates = datesToLookUp(chosen);
  const first = dates[0] ?? chosen.weekends[0] ?? '';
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
