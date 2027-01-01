import { addDays } from '../time/week.js';

const DAYS_IN_WEEK = 7;
const WEEKS_A_SIXTH_DAY_STAYS_OWED = 8;
const DAYS_IN_A_HEAVY_WEEK = 6;

export const MOST_DAYS_A_WEEK = 5;

type DaysInWeekArguments = { worked: Set<string>; weekStart: string };

function daysInWeek({ worked, weekStart }: DaysInWeekArguments) {
  return Array.from({ length: DAYS_IN_WEEK }, (_, day) => addDays(weekStart, day)).filter((date) => worked.has(date))
    .length;
}

type DaysInARowArguments = { worked: Set<string>; from: string; step: 1 | -1 };

function daysInARow({ worked, from, step }: DaysInARowArguments) {
  let days = 0;
  while (worked.has(addDays(from, step * days))) {
    days += 1;
  }
  return days;
}

type SixthDaysOwedArguments = { worked: Set<string>; weekStart: string; usualDays: number; ordinaryWeeks: string[] };

function sixthDaysOwed({ worked, weekStart, usualDays, ordinaryWeeks }: SixthDaysOwedArguments) {
  const daysThatGiveOneBack = Math.min(MOST_DAYS_A_WEEK, usualDays || MOST_DAYS_A_WEEK);
  let owed = 0;
  for (let weeksAgo = WEEKS_A_SIXTH_DAY_STAYS_OWED; weeksAgo > 0; weeksAgo -= 1) {
    const earlierWeek = addDays(weekStart, -DAYS_IN_WEEK * weeksAgo);
    const days = daysInWeek({ worked, weekStart: earlierWeek });
    if (days >= DAYS_IN_A_HEAVY_WEEK) {
      owed += days - MOST_DAYS_A_WEEK;
      continue;
    }
    if (owed > 0 && days < daysThatGiveOneBack && ordinaryWeeks.includes(earlierWeek)) {
      owed -= 1;
    }
  }
  return owed;
}

type IsSixthDayBarredArguments = { dates: Iterable<string>; weekStart: string };

function isSixthDayBarred({ dates, weekStart }: IsSixthDayBarredArguments) {
  const worked = new Set(dates);
  return [-DAYS_IN_WEEK, DAYS_IN_WEEK].some(
    (offset) => daysInWeek({ worked, weekStart: addDays(weekStart, offset) }) >= DAYS_IN_A_HEAVY_WEEK,
  );
}

type AddsBarredDayArguments = { dates: Iterable<string>; date: string; weekStart: string };

export function addsBarredDay({ dates, date, weekStart }: AddsBarredDayArguments): boolean {
  const worked = new Set(dates);
  return (
    !worked.has(date) &&
    daysInWeek({ worked, weekStart }) >= MOST_DAYS_A_WEEK &&
    isSixthDayBarred({ dates: worked, weekStart })
  );
}

export interface WorkDays {
  lastWeekDays: number;
  nextWeekDays: number;
  inARowBefore: number;
  inARowAfter: number;
  usualDays: number;
  sixthDaysOwed: number;
  isSixthDayBarred: boolean;
}

type WorkDaysOfArguments = { dates: Iterable<string>; weekStart: string; usualDays: number; ordinaryWeeks: string[] };

export function workDaysOf({ dates, weekStart, usualDays, ordinaryWeeks }: WorkDaysOfArguments): WorkDays {
  const worked = new Set(dates);
  const nextWeek = addDays(weekStart, DAYS_IN_WEEK);
  return {
    lastWeekDays: daysInWeek({ worked, weekStart: addDays(weekStart, -DAYS_IN_WEEK) }),
    nextWeekDays: daysInWeek({ worked, weekStart: nextWeek }),
    inARowBefore: daysInARow({ worked, from: addDays(weekStart, -1), step: -1 }),
    inARowAfter: daysInARow({ worked, from: nextWeek, step: 1 }),
    usualDays,
    sixthDaysOwed: sixthDaysOwed({ worked, weekStart, usualDays, ordinaryWeeks }),
    isSixthDayBarred: isSixthDayBarred({ dates: worked, weekStart }),
  };
}
