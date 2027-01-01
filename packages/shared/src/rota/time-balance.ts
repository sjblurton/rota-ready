import { unavailableOn, type StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { addDays, daysBetween, weekDays, weekStartOfDate } from '../time/week.js';

const DAYS_IN_WEEK = 7;
const WEEKS_A_DIFFERENCE_LASTS = 8;
const WEEKS_A_DIFFERENCE_COUNTS_IN_FULL = 4;
const MOST_USUAL_DAYS = 5;
const DAYS_WORKED_FOR_AN_OWN_DAY = 3;
const DEFAULT_DAY_MINUTES = 8 * 60;
const QUARTER_HOUR = 15;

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
}

export interface StaffMemberTime {
  id: string;
  usualRole: string;
  targetMinutes: number | null;
  maximumMinutes: number | null;
  days: WorkedDay[];
  countedWeeks: string[];
  draftWeeks: string[];
  unavailable: StaffMemberUnavailable;
}

export interface TimeBalance {
  balanceMinutes: number;
  dayMinutes: number;
  usualDays: number;
  isAwayThisWeek: boolean;
  aimMinutes: number;
  change: { kind: TimeChangeKind; minutes: number } | null;
}

interface Difference {
  weekStart: string;
  minutes: number;
  isNeverShort: boolean;
}

function medianOf(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lower = sorted[Math.ceil(sorted.length / 2) - 1] ?? 0;
  return (lower + upper) / 2;
}

type WeeksBetweenArguments = { from: string; to: string };

const weeksBetween = ({ from, to }: WeeksBetweenArguments) => daysBetween({ from, to }) / DAYS_IN_WEEK;

const toQuarterHour = (minutes: number) => Math.round(minutes / QUARTER_HOUR) * QUARTER_HOUR;

function minutesByDate(days: WorkedDay[]) {
  return new Map(
    [...Map.groupBy(days, ({ date }) => date)].map(([date, onDate]) => [
      date,
      onDate.reduce((total, { minutes }) => total + minutes, 0),
    ]),
  );
}

type RecentDaysArguments<Day> = { days: Day[]; weekStart: string };

export function recentDays<Day extends WorkedDay>({ days, weekStart }: RecentDaysArguments<Day>) {
  const from = addDays(weekStart, -DAYS_IN_WEEK * WEEKS_A_DIFFERENCE_LASTS);
  return days.filter(({ date }) => date >= from && date < weekStart);
}

function weekdaysFreeEveryWeek(weekStart: string, { everyWeek }: StaffMemberUnavailable) {
  return weekDays(weekStart).filter((date) => !unavailableOn(date, { dates: [], everyWeek })?.allDay);
}

const weekdayOf = (date: string) => daysBetween({ from: weekStartOfDate(date), to: date });

const hasDateAway = (weekStart: string, { dates }: StaffMemberUnavailable) =>
  weekDays(weekStart).some((date) => unavailableOn(date, { dates, everyWeek: [] }));

function daysFreeIn(weekStart: string, unavailable: StaffMemberUnavailable) {
  return weekdaysFreeEveryWeek(weekStart, unavailable).filter(
    (date) => !unavailableOn(date, { dates: unavailable.dates, everyWeek: [] }),
  ).length;
}

type UsualWeeksOfArguments = { days: WorkedDay[]; member: StaffMemberTime };

type OrdinaryWeeksOfArguments = Pick<StaffMemberTime, 'countedWeeks' | 'draftWeeks' | 'unavailable'>;

export function ordinaryWeeksOf({ countedWeeks, draftWeeks, unavailable }: OrdinaryWeeksOfArguments): string[] {
  return countedWeeks.filter((week) => !draftWeeks.includes(week) && !hasDateAway(week, unavailable));
}

function usualWeeksOf({ days, member }: UsualWeeksOfArguments) {
  const weeks = [...Map.groupBy(days, ({ date }) => weekStartOfDate(date))];
  const ordinaryWeeks = new Set(ordinaryWeeksOf(member));
  const ordinary = weeks.filter(([week]) => ordinaryWeeks.has(week));
  return (ordinary.length > 0 ? ordinary : weeks).map(([, worked]) => worked);
}

const usualDaysOf = (weeks: WorkedDay[][]) => Math.round(medianOf(weeks.map((week) => minutesByDate(week).size)));

type UsualDaysWorkedArguments = { member: StaffMemberTime; weekStart: string };

export function usualDaysWorked({ member, weekStart }: UsualDaysWorkedArguments): number {
  return usualDaysOf(usualWeeksOf({ days: recentDays({ days: member.days, weekStart }), member }));
}

function regularWeekdaysOf(weeks: WorkedDay[][]) {
  const weekdays = weeks.flatMap((week) => [...new Set(week.map(({ date }) => weekdayOf(date)))]);
  const timesWorked = [...Map.groupBy(weekdays, (weekday) => weekday)];
  return new Set(timesWorked.filter(([, times]) => times.length * 2 >= weeks.length).map(([weekday]) => weekday));
}

interface UsualWeek {
  days: number;
  regularWeekdays: Set<number>;
  latelyWeekdays: Set<number>;
}

type AwayMinutesArguments = { member: StaffMemberTime; targetMinutes: number; weekStart: string; usual: UsualWeek };

function awayMinutes({ member: { days, unavailable }, targetMinutes, weekStart, usual }: AwayMinutesArguments) {
  const freeWeekdays = weekdaysFreeEveryWeek(weekStart, unavailable);
  const worked = new Set(days.map(({ date }) => date));
  const isAway = (date: string) =>
    !worked.has(date) && Boolean(unavailableOn(date, { dates: unavailable.dates, everyWeek: [] }));
  const datesAway = freeWeekdays.filter((date) => isAway(date)).length;
  if (datesAway === 0) {
    return 0;
  }
  const usualDays = usual.days || Math.min(MOST_USUAL_DAYS, freeWeekdays.length);
  const weekdaysNotAway = freeWeekdays.filter((date) => !isAway(date)).map((date) => weekdayOf(date));
  const regularDays = weekdaysNotAway.filter((weekday) => usual.regularWeekdays.has(weekday)).length;
  const otherDays = weekdaysNotAway.filter(
    (weekday) =>
      !usual.regularWeekdays.has(weekday) && (usual.latelyWeekdays.size === 0 || usual.latelyWeekdays.has(weekday)),
  ).length;
  const movingDays = Math.max(0, usualDays - usual.regularWeekdays.size);
  const daysTheyCannotFit = usualDays - regularDays - Math.min(movingDays, otherDays);
  const daysWorked = weekDays(weekStart).filter((date) => worked.has(date)).length;
  const daysCredited = Math.max(0, Math.min(daysTheyCannotFit, datesAway, usualDays - daysWorked));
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
  const isLeftCounted = left > 0 || !week.isNeverShort;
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
  const { draftWeeks, unavailable } = member;
  const differences = member.countedWeeks
    .filter((week) => week < weekStart)
    .toSorted()
    .map((week) => {
      const minutes = (worked.get(week) ?? []).reduce((total, day) => total + day.minutes, 0);
      const away = awayMinutes({ member, targetMinutes, weekStart: week, usual });
      const isNeverShort =
        draftWeeks.includes(week) || hasDateAway(week, unavailable) || daysFreeIn(week, unavailable) === 0;
      return { weekStart: week, minutes: minutes + away - targetMinutes, isNeverShort };
    })
    .filter(({ weekStart: week, isNeverShort }) => worked.has(week) || !isNeverShort);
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
  const halfDay = toQuarterHour(dayMinutes / 2);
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

type TimeBalanceOfArguments = { member: StaffMemberTime; team: StaffMemberTime[]; weekStart: string };

export function timeBalanceOf({ member, team, weekStart }: TimeBalanceOfArguments): TimeBalance | null {
  const { targetMinutes, maximumMinutes, unavailable } = member;
  const daysFree = daysFreeIn(weekStart, unavailable);
  if (targetMinutes === null || daysFree === 0) {
    return null;
  }
  const own = recentDays({ days: member.days, weekStart });
  const roleDays = team
    .filter(({ id, usualRole }) => id !== member.id && usualRole === member.usualRole)
    .flatMap(({ days }) => dayLengthsOf(recentDays({ days, weekStart })));
  const dayMinutes = toQuarterHour(dayMinutesOf({ ownDays: dayLengthsOf(own), roleDays }));
  const usualWeeks = usualWeeksOf({ days: own, member });
  const usualDays = usualDaysOf(usualWeeks);
  const usual = {
    days: usualDays,
    regularWeekdays: regularWeekdaysOf(usualWeeks),
    latelyWeekdays: new Set(own.map(({ date }) => weekdayOf(date))),
  };
  const balanceMinutes = balanceMinutesOf({ member, targetMinutes, weekStart, usual });
  const away = awayMinutes({ member, targetMinutes, weekStart, usual });
  const weekTargetMinutes = targetMinutes - away;
  const usualDaysLeft = Math.round((usualDays * weekTargetMinutes) / targetMinutes);
  const hasRoomForAShift = usualDaysLeft < Math.min(MOST_USUAL_DAYS, daysFree);
  const minutesBelowMaximum = (maximumMinutes ?? Infinity) - weekTargetMinutes;
  const change =
    weekTargetMinutes > 0 ? changeOf({ balanceMinutes, dayMinutes, hasRoomForAShift, minutesBelowMaximum }) : null;
  const aimed = Math.max(0, weekTargetMinutes + (change?.minutes ?? 0));
  const isDayOffAUsualDay = change?.kind === timeChangeKind.full_day_off && away === 0 && usualDays > 0;
  const mostDayOffMinutes = isDayOffAUsualDay ? (usualDays - 1) * dayMinutes : Infinity;
  return {
    balanceMinutes,
    dayMinutes,
    usualDays,
    isAwayThisWeek: away > 0,
    aimMinutes: Math.min(aimed, mostDayOffMinutes, maximumMinutes ?? aimed),
    change,
  };
}
