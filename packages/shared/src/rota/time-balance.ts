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

type TimeChangeKind = (typeof timeChangeKind)[keyof typeof timeChangeKind];

export interface WorkedDay {
  date: string;
  minutes: number;
  isElsewhere?: boolean;
}

export interface StaffMemberTime {
  id: string;
  usualRole: string;
  targetMinutes: number | null;
  maximumMinutes: number | null;
  days: WorkedDay[];
  countedWeeks: string[];
  draftWeeks: string[];
  bookedElsewhereMinutes: number | null;
  unavailable: StaffMemberUnavailable;
}

export interface TimeBalance {
  balanceMinutes: number;
  dayMinutes: number;
  usualDays: number;
  isAwayThisWeek: boolean;
  aimMinutes: number;
  isTimeOffGivenElsewhere: boolean;
  change: { kind: TimeChangeKind; minutes: number } | null;
}

interface Difference {
  weekStart: string;
  minutes: number;
  isDraft: boolean;
}

function medianOf(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lower = sorted[Math.ceil(sorted.length / 2) - 1] ?? 0;
  return (lower + upper) / 2;
}

type WeeksBetweenArguments = { from: string; to: string };

const weeksBetween = ({ from, to }: WeeksBetweenArguments) => daysBetween({ from, to }) / DAYS_IN_WEEK;

function minutesByDate(days: WorkedDay[]) {
  return new Map(
    [...Map.groupBy(days, ({ date }) => date)].map(([date, onDate]) => [
      date,
      onDate.reduce((total, { minutes }) => total + minutes, 0),
    ]),
  );
}

type RecentDaysArguments = { days: WorkedDay[]; weekStart: string };

function recentDays({ days, weekStart }: RecentDaysArguments) {
  const from = addDays(weekStart, -DAYS_IN_WEEK * WEEKS_A_DIFFERENCE_LASTS);
  return days.filter(({ date }) => date >= from && date < weekStart);
}

function weekdaysFreeEveryWeek(weekStart: string, { everyWeek }: StaffMemberUnavailable) {
  return weekDays(weekStart).filter((date) => !unavailableOn(date, { dates: [], everyWeek })?.allDay);
}

const weekdayOf = (date: string) => daysBetween({ from: weekStartOfDate(date), to: date });

type UsualDaysWeeksArguments = { days: WorkedDay[]; member: StaffMemberTime };

function usualWeeksOf({ days, member: { draftWeeks, unavailable } }: UsualDaysWeeksArguments) {
  const weeks = [...Map.groupBy(days, ({ date }) => weekStartOfDate(date))];
  const ordinary = weeks.filter(
    ([week]) =>
      !draftWeeks.includes(week) &&
      weekDays(week).every((date) => !unavailableOn(date, { dates: unavailable.dates, everyWeek: [] })),
  );
  return (ordinary.length > 0 ? ordinary : weeks).map(([, worked]) => worked);
}

const usualDaysOf = (weeks: WorkedDay[][]) => Math.round(medianOf(weeks.map((week) => minutesByDate(week).size)));

function usualMinutesElsewhereOf(weeks: WorkedDay[][]) {
  return medianOf(
    weeks.map((week) =>
      week.filter(({ isElsewhere }) => isElsewhere).reduce((total, { minutes }) => total + minutes, 0),
    ),
  );
}

interface UsualWeek {
  days: number;
  weekdays: Set<number>;
}

type AwayMinutesArguments = { member: StaffMemberTime; targetMinutes: number; weekStart: string; usual: UsualWeek };

function awayMinutes({ member: { days, unavailable }, targetMinutes, weekStart, usual }: AwayMinutesArguments) {
  const freeWeekdays = weekdaysFreeEveryWeek(weekStart, unavailable);
  const lately = freeWeekdays.filter((date) => usual.weekdays.size === 0 || usual.weekdays.has(weekdayOf(date)));
  const worked = new Set(days.map(({ date }) => date));
  const away = lately.filter(
    (date) => !worked.has(date) && unavailableOn(date, { dates: unavailable.dates, everyWeek: [] }),
  );
  if (away.length === 0) {
    return 0;
  }
  const usualDays = usual.days || Math.min(MOST_USUAL_DAYS, freeWeekdays.length);
  const daysWorked = weekDays(weekStart).filter((date) => worked.has(date)).length;
  const daysTheyCannotFit = usualDays - (lately.length - away.length);
  const daysCredited = Math.max(0, Math.min(daysTheyCannotFit, usualDays - daysWorked));
  return Math.round((targetMinutes * daysCredited) / usualDays);
}

function settle(unpaid: Difference[], week: Difference): Difference[] {
  let left = week.minutes;
  const stillUnpaid = unpaid
    .filter(({ weekStart }) => weeksBetween({ from: weekStart, to: week.weekStart }) <= WEEKS_A_DIFFERENCE_LASTS)
    .map((earlier) => {
      if (Math.sign(earlier.minutes) !== -Math.sign(left)) {
        return earlier;
      }
      const paid = Math.sign(left) * Math.min(Math.abs(left), Math.abs(earlier.minutes));
      left -= paid;
      return { ...earlier, minutes: earlier.minutes + paid };
    })
    .filter(({ minutes }) => minutes !== 0);
  const isLeftCounted = left > 0 || !week.isDraft;
  return isLeftCounted ? [...stillUnpaid, { ...week, minutes: left }] : stillUnpaid;
}

function shareStillCounting(age: number) {
  const weeksLeft = WEEKS_A_DIFFERENCE_LASTS + 1 - age;
  const weeksFading = WEEKS_A_DIFFERENCE_LASTS + 1 - WEEKS_A_DIFFERENCE_COUNTS_IN_FULL;
  return Math.max(0, Math.min(1, weeksLeft / weeksFading));
}

type BalanceMinutesOfArguments = {
  member: StaffMemberTime;
  targetMinutes: number;
  weekStart: string;
  usual: UsualWeek;
};

function balanceMinutesOf({ member, targetMinutes, weekStart, usual }: BalanceMinutesOfArguments) {
  const worked = Map.groupBy(member.days, ({ date }) => weekStartOfDate(date));
  const differences = member.countedWeeks
    .filter((week) => week < weekStart && (worked.has(week) || !member.draftWeeks.includes(week)))
    .toSorted()
    .map((week) => {
      const minutes = (worked.get(week) ?? []).reduce((total, day) => total + day.minutes, 0);
      const away = awayMinutes({ member, targetMinutes, weekStart: week, usual });
      return { weekStart: week, minutes: minutes + away - targetMinutes, isDraft: member.draftWeeks.includes(week) };
    });
  let unpaid: Difference[] = [];
  for (const difference of differences) {
    unpaid = settle(unpaid, difference);
  }
  const stillCounting = unpaid.map(
    ({ weekStart: week, minutes }) => minutes * shareStillCounting(weeksBetween({ from: week, to: weekStart })),
  );
  return Math.round(stillCounting.reduce((total, minutes) => total + minutes, 0));
}

const dayLengthsOf = (days: WorkedDay[]) => [...minutesByDate(days).values()];

type DayMinutesOfArguments = { ownDays: number[]; roleDays: number[] };

function dayMinutesOf({ ownDays, roleDays }: DayMinutesOfArguments) {
  if (ownDays.length >= DAYS_WORKED_FOR_AN_OWN_DAY) {
    return medianOf(ownDays);
  }
  return roleDays.length > 0 ? medianOf(roleDays) : DEFAULT_DAY_MINUTES;
}

type ChangeOfArguments = {
  balanceMinutes: number;
  dayMinutes: number;
  hasRoomForAShift: boolean;
  minutesBelowMaximum: number;
};

function changeOf({
  balanceMinutes,
  dayMinutes,
  hasRoomForAShift,
  minutesBelowMaximum,
}: ChangeOfArguments): TimeBalance['change'] {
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
  const extra = Math.min(dayMinutes, -balanceMinutes, minutesBelowMaximum);
  if (extra <= 0) {
    return null;
  }
  const isAShift = hasRoomForAShift && minutesBelowMaximum >= halfDay;
  return { kind: isAShift ? timeChangeKind.extra_shift : timeChangeKind.longer_shifts, minutes: extra };
}

type ChangeStillToMakeArguments = { change: TimeBalance['change']; givenMinutes: number; dayMinutes: number };

function changeStillToMake({ change, givenMinutes, dayMinutes }: ChangeStillToMakeArguments) {
  if (givenMinutes === 0 || !change || change.minutes > 0) {
    return change;
  }
  const left = -change.minutes - givenMinutes;
  if (left < dayMinutes / 2) {
    return null;
  }
  return left < dayMinutes ? { kind: timeChangeKind.half_day, minutes: -dayMinutes / 2 } : change;
}

type TimeBalanceOfArguments = { member: StaffMemberTime; team: StaffMemberTime[]; weekStart: string };

export function timeBalanceOf({ member, team, weekStart }: TimeBalanceOfArguments): TimeBalance | null {
  const { targetMinutes, maximumMinutes, unavailable } = member;
  if (targetMinutes === null) {
    return null;
  }
  const own = recentDays({ days: member.days, weekStart });
  const roleDays = team
    .filter(({ id, usualRole }) => id !== member.id && usualRole === member.usualRole)
    .flatMap(({ days }) => dayLengthsOf(recentDays({ days, weekStart })));
  const dayMinutes = dayMinutesOf({ ownDays: dayLengthsOf(own), roleDays });
  const usualWeeks = usualWeeksOf({ days: own, member });
  const usualDays = usualDaysOf(usualWeeks);
  const usual = { days: usualDays, weekdays: new Set(own.map(({ date }) => weekdayOf(date))) };
  const balanceMinutes = balanceMinutesOf({ member, targetMinutes, weekStart, usual });
  const away = awayMinutes({ member, targetMinutes, weekStart, usual });
  const weekTargetMinutes = targetMinutes - away;
  const daysFree = weekdaysFreeEveryWeek(weekStart, unavailable).filter(
    (date) => !unavailableOn(date, { dates: unavailable.dates, everyWeek: [] }),
  ).length;
  const hasRoomForAShift = usualDays < Math.min(MOST_USUAL_DAYS, daysFree);
  const minutesBelowMaximum = (maximumMinutes ?? Infinity) - weekTargetMinutes;
  const change =
    weekTargetMinutes > 0 ? changeOf({ balanceMinutes, dayMinutes, hasRoomForAShift, minutesBelowMaximum }) : null;
  const aimed = Math.max(0, weekTargetMinutes + (change?.minutes ?? 0));
  const { bookedElsewhereMinutes } = member;
  const givenMinutes =
    bookedElsewhereMinutes === null ? 0 : Math.max(0, usualMinutesElsewhereOf(usualWeeks) - bookedElsewhereMinutes);
  const stillToMake = changeStillToMake({ change, givenMinutes, dayMinutes });
  return {
    balanceMinutes,
    dayMinutes,
    usualDays,
    isAwayThisWeek: away > 0,
    aimMinutes: Math.min(aimed, maximumMinutes ?? aimed),
    isTimeOffGivenElsewhere: change !== null && stillToMake === null,
    change: stillToMake,
  };
}
