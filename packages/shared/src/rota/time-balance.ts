import { unavailableOn, type StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { addDays, daysBetween, weekDays, weekStartOfDate } from '../time/week.js';

const DAYS_IN_WEEK = 7;
const WEEKS_A_DIFFERENCE_LASTS = 8;
const WEEKS_A_DIFFERENCE_COUNTS_IN_FULL = 4;
const MOST_USUAL_DAYS = 5;
const DAYS_WORKED_FOR_AN_OWN_DAY = 3;
const DEFAULT_DAY_MINUTES = 8 * 60;

export const BALANCE_HISTORY_WEEKS = 2 * WEEKS_A_DIFFERENCE_LASTS;

export const timeChangeKind = {
  full_day_off: 'full_day_off',
  half_day: 'half_day',
  extra_shift: 'extra_shift',
  longer_shifts: 'longer_shifts',
} as const;

export type TimeChangeKind = (typeof timeChangeKind)[keyof typeof timeChangeKind];

export interface WorkedDay {
  date: string;
  minutes: number;
}

export interface StaffMemberTime {
  id: string;
  usualRole: string;
  targetMinutes: number | null;
  maximumMinutes: number | null;
  days: WorkedDay[];
  countedWeeks: string[];
  unavailable: StaffMemberUnavailable;
}

export interface TimeBalance {
  balanceMinutes: number;
  dayMinutes: number;
  usualDays: number;
  isAwayThisWeek: boolean;
  weekTargetMinutes: number;
  aimMinutes: number;
  change: { kind: TimeChangeKind; minutes: number } | null;
}

interface Difference {
  weekStart: string;
  minutes: number;
}

function medianOf(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lower = sorted[Math.ceil(sorted.length / 2) - 1] ?? 0;
  return (lower + upper) / 2;
}

const weeksBetween = (from: string, to: string) => daysBetween({ from, to }) / DAYS_IN_WEEK;

function minutesByDate(days: WorkedDay[]) {
  return new Map(
    [...Map.groupBy(days, ({ date }) => date)].map(([date, onDate]) => [
      date,
      onDate.reduce((total, { minutes }) => total + minutes, 0),
    ]),
  );
}

type RecentArguments = { days: WorkedDay[]; weekStart: string };

function recentDays({ days, weekStart }: RecentArguments) {
  const from = addDays(weekStart, -DAYS_IN_WEEK * WEEKS_A_DIFFERENCE_LASTS);
  return days.filter(({ date }) => date >= from && date < weekStart);
}

function weekdaysFreeEveryWeek(weekStart: string, { everyWeek }: StaffMemberUnavailable) {
  return weekDays(weekStart).filter((date) => !unavailableOn(date, { dates: [], everyWeek })?.allDay);
}

type AwayMinutesArguments = { member: StaffMemberTime; targetMinutes: number; weekStart: string };

function awayMinutes({ member: { days, unavailable }, targetMinutes, weekStart }: AwayMinutesArguments) {
  const freeWeekdays = weekdaysFreeEveryWeek(weekStart, unavailable);
  const worked = new Set(days.map(({ date }) => date));
  const away = freeWeekdays.filter(
    (date) => !worked.has(date) && unavailableOn(date, { dates: unavailable.dates, everyWeek: [] }),
  );
  return freeWeekdays.length === 0 ? 0 : Math.round((targetMinutes * away.length) / freeWeekdays.length);
}

function settle(unpaid: Difference[], week: Difference): Difference[] {
  let left = week.minutes;
  const stillUnpaid = unpaid
    .filter(({ weekStart }) => weeksBetween(weekStart, week.weekStart) <= WEEKS_A_DIFFERENCE_LASTS)
    .map((earlier) => {
      if (Math.sign(earlier.minutes) !== -Math.sign(left)) {
        return earlier;
      }
      const paid = Math.sign(left) * Math.min(Math.abs(left), Math.abs(earlier.minutes));
      left -= paid;
      return { ...earlier, minutes: earlier.minutes + paid };
    })
    .filter(({ minutes }) => minutes !== 0);
  return [...stillUnpaid, { ...week, minutes: left }];
}

function shareStillCounting(age: number) {
  const weeksLeft = WEEKS_A_DIFFERENCE_LASTS + 1 - age;
  const weeksFading = WEEKS_A_DIFFERENCE_LASTS + 1 - WEEKS_A_DIFFERENCE_COUNTS_IN_FULL;
  return Math.max(0, Math.min(1, weeksLeft / weeksFading));
}

type BalanceMinutesArguments = { member: StaffMemberTime; targetMinutes: number; weekStart: string };

function balanceMinutesOf({ member, targetMinutes, weekStart }: BalanceMinutesArguments) {
  const worked = Map.groupBy(member.days, ({ date }) => weekStartOfDate(date));
  const differences = member.countedWeeks
    .filter((week) => week < weekStart)
    .toSorted()
    .map((week) => {
      const minutes = (worked.get(week) ?? []).reduce((total, day) => total + day.minutes, 0);
      return {
        weekStart: week,
        minutes: minutes + awayMinutes({ member, targetMinutes, weekStart: week }) - targetMinutes,
      };
    });
  let unpaid: Difference[] = [];
  for (const difference of differences) {
    unpaid = settle(unpaid, difference);
  }
  const stillCounting = unpaid.map(
    ({ weekStart: week, minutes }) => minutes * shareStillCounting(weeksBetween(week, weekStart)),
  );
  return Math.round(stillCounting.reduce((total, minutes) => total + minutes, 0));
}

const dayLengthsOf = (days: WorkedDay[]) => [...minutesByDate(days).values()];

type DayMinutesArguments = { ownDays: number[]; roleDays: number[] };

function dayMinutesOf({ ownDays, roleDays }: DayMinutesArguments) {
  if (ownDays.length >= DAYS_WORKED_FOR_AN_OWN_DAY) {
    return medianOf(ownDays);
  }
  return roleDays.length > 0 ? medianOf(roleDays) : DEFAULT_DAY_MINUTES;
}

function usualDaysOf(days: WorkedDay[]) {
  const perWeek = [...Map.groupBy(days, ({ date }) => weekStartOfDate(date)).values()].map(
    (week) => minutesByDate(week).size,
  );
  return Math.min(MOST_USUAL_DAYS, Math.round(medianOf(perWeek)));
}

type ChangeArguments = { balanceMinutes: number; dayMinutes: number; hasRoomForAShift: boolean };

function changeOf({ balanceMinutes, dayMinutes, hasRoomForAShift }: ChangeArguments): TimeBalance['change'] {
  const halfDay = dayMinutes / 2;
  if (Math.abs(balanceMinutes) < halfDay) {
    return null;
  }
  if (balanceMinutes >= dayMinutes) {
    return { kind: timeChangeKind.full_day_off, minutes: -dayMinutes };
  }
  if (balanceMinutes > 0) {
    return { kind: timeChangeKind.half_day, minutes: -halfDay };
  }
  const kind = hasRoomForAShift ? timeChangeKind.extra_shift : timeChangeKind.longer_shifts;
  return { kind, minutes: Math.min(dayMinutes, -balanceMinutes) };
}

type TimeBalanceArguments = { member: StaffMemberTime; team: StaffMemberTime[]; weekStart: string };

export function timeBalanceOf({ member, team, weekStart }: TimeBalanceArguments): TimeBalance | null {
  const { targetMinutes, maximumMinutes, unavailable } = member;
  if (targetMinutes === null) {
    return null;
  }
  const own = recentDays({ days: member.days, weekStart });
  const roleDays = team
    .filter(({ id, usualRole }) => id !== member.id && usualRole === member.usualRole)
    .flatMap(({ days }) => dayLengthsOf(recentDays({ days, weekStart })));
  const dayMinutes = dayMinutesOf({ ownDays: dayLengthsOf(own), roleDays });
  const usualDays = usualDaysOf(own);
  const balanceMinutes = balanceMinutesOf({ member, targetMinutes, weekStart });
  const away = awayMinutes({ member, targetMinutes, weekStart });
  const weekTargetMinutes = targetMinutes - away;
  const daysFree = weekdaysFreeEveryWeek(weekStart, unavailable).length;
  const hasRoomForAShift = usualDays < Math.min(MOST_USUAL_DAYS, daysFree);
  const change = weekTargetMinutes > 0 ? changeOf({ balanceMinutes, dayMinutes, hasRoomForAShift }) : null;
  const aimed = Math.max(0, weekTargetMinutes + (change?.minutes ?? 0));
  return {
    balanceMinutes,
    dayMinutes,
    usualDays,
    isAwayThisWeek: away > 0,
    weekTargetMinutes,
    aimMinutes: Math.min(aimed, maximumMinutes ?? aimed),
    change,
  };
}
