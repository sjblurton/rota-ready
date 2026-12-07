import { addDays, DAILY_REST_HOURS, shiftEndsAt, zonedTimeToUtc } from '@rota-ready/shared';
import {
  BAR,
  BUSY_WEEKENDS_QUIET_MONDAYS,
  FRIDAY,
  isChristmasDay,
  KITCHEN,
  MONDAY,
  SATURDAY,
  STAFF,
  SUNDAY,
  THURSDAY,
  TIME_ZONE,
  TUESDAY,
  UNTIL_CLOSE,
  WEDNESDAY,
  withChanges,
  type PlannedDepartment,
  type PlannedShift,
  type PlannedStaffMember,
  type WeekChanges,
} from './busy-venue-plan.js';

export const WEEKS_IN_A_YEAR = 52;
const DAYS_IN_A_WEEK = 7;
const WEEKS_PER_TREND_STEP = 6;
const MINUTE_MS = 60_000;
const QUARTER_HOUR_MS = 15 * MINUTE_MS;
const DAILY_REST_MS = DAILY_REST_HOURS * 60 * MINUTE_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;
const GRADUATION_FIRST_MONDAY = '07-06';
const GRADUATION_LAST_MONDAY = '07-19';
const JANUARY = '01';

const TREND_POOL: [name: string, day: number][] = [
  ['Marek Nowak', TUESDAY],
  ['Liam Byrne', THURSDAY],
  ['Jo Bloggs', WEDNESDAY],
  ['Aisha Khan', THURSDAY],
  ['Kit Morgan', WEDNESDAY],
  ['Dan Price', SUNDAY],
  ['Grace Lee', FRIDAY],
];

const QUIET_JANUARY: [name: string, day: number][] = [
  ['Tom Okafor', SUNDAY],
  ['Sam Jones', MONDAY],
  ['Jo Bloggs', FRIDAY],
  ['Liam Byrne', SUNDAY],
  ['Kit Morgan', SATURDAY],
];

const GRADUATION_EXTRAS: WeekChanges['extra'] = [
  ['Priya Shah', [SUNDAY, '11:00', '19:00']],
  ['Ellie Ward', [THURSDAY, '14:00', UNTIL_CLOSE]],
  ['Dan Price', [THURSDAY, '17:00', UNTIL_CLOSE]],
  ['Kit Morgan', [THURSDAY, '17:00', '22:30', 'Kitchen Porter']],
  ['Grace Lee', [WEDNESDAY, '17:00', UNTIL_CLOSE]],
  ['Liam Byrne', [WEDNESDAY, '17:00', UNTIL_CLOSE]],
  ['Aisha Khan', [FRIDAY, '12:00', '18:00']],
];

export interface YearShift {
  name: string;
  role: string;
  department: string;
  startsAt: Date;
  endsAt: Date;
  untilClose: boolean;
}

function weeksBetween(earlier: string, later: string) {
  return Math.round((Date.parse(later) - Date.parse(earlier)) / (DAYS_IN_A_WEEK * DAY_MS));
}

export function yearWeekStartsBefore(lastWeek: string, weeks: number) {
  return Array.from({ length: weeks }, (_, index) => addDays(lastWeek, -DAYS_IN_A_WEEK * (weeks - index)));
}

function trendStepsOn(weekStart: string, lastWeek: string) {
  const weeksAgo = weeksBetween(weekStart, lastWeek);
  return Math.max(0, Math.min(TREND_POOL.length, Math.floor((WEEKS_IN_A_YEAR - weeksAgo) / WEEKS_PER_TREND_STEP)));
}

export function isGraduationWeek(weekStart: string) {
  const monthAndDay = weekStart.slice(5);
  return GRADUATION_FIRST_MONDAY <= monthAndDay && monthAndDay <= GRADUATION_LAST_MONDAY;
}

export function isQuietJanuaryWeek(weekStart: string) {
  return addDays(weekStart, THURSDAY).slice(5, 7) === JANUARY;
}

function changesOf(weekStart: string, lastWeek: string): WeekChanges {
  return {
    off: [...TREND_POOL.slice(trendStepsOn(weekStart, lastWeek)), ...(isQuietJanuaryWeek(weekStart) ? QUIET_JANUARY : [])],
    extra: isGraduationWeek(weekStart) ? GRADUATION_EXTRAS : [],
  };
}

function departmentOf(role: string): PlannedDepartment {
  return KITCHEN.roles.includes(role) ? KITCHEN : BAR;
}

function timedShift(plan: PlannedStaffMember, weekStart: string, [day, startTime, endTime, plannedRole]: PlannedShift): YearShift[] {
  const role = plannedRole ?? plan.usualRole;
  const department = departmentOf(role);
  const date = addDays(weekStart, day);
  const hours = department.openingHours.find(({ days }) => days.includes(day));
  if (!hours || isChristmasDay(date)) return [];
  const untilClose = endTime === UNTIL_CLOSE;
  const endsAt = untilClose
    ? new Date(shiftEndsAt(date, hours.opensAt, hours.closesAt, TIME_ZONE).getTime() + department.closeDownMinutes * MINUTE_MS)
    : shiftEndsAt(date, startTime, endTime, TIME_ZONE);
  return [{ name: plan.name, role, department: department.name, startsAt: zonedTimeToUtc(date, startTime, TIME_ZONE), endsAt, untilClose }];
}

function byStart(a: YearShift, b: YearShift) {
  return a.startsAt.getTime() - b.startsAt.getTime();
}

function rested(shifts: YearShift[], lastShiftOfWeekBefore: YearShift | undefined) {
  return [...shifts].sort(byStart).reduce<YearShift[]>((kept, shift) => {
    const before = kept.at(-1) ?? lastShiftOfWeekBefore;
    const earliestStart = before ? before.endsAt.getTime() + DAILY_REST_MS : -Infinity;
    if (shift.startsAt.getTime() >= earliestStart) return [...kept, shift];
    const startsAt = new Date(Math.ceil(earliestStart / QUARTER_HOUR_MS) * QUARTER_HOUR_MS);
    return startsAt < shift.endsAt ? [...kept, { ...shift, startsAt }] : kept;
  }, []);
}

function plannedShiftsOf(plan: PlannedStaffMember, weekStart: string, lastWeek: string) {
  const planned = withChanges(plan.name, withChanges(plan.name, plan.shifts, BUSY_WEEKENDS_QUIET_MONDAYS), changesOf(weekStart, lastWeek));
  return planned.flatMap((shift) => timedShift(plan, weekStart, shift)).sort(byStart);
}

export function shiftsOfYearWeek(weekStart: string, lastWeek: string): YearShift[] {
  return STAFF.flatMap((plan) =>
    rested(plannedShiftsOf(plan, weekStart, lastWeek), plannedShiftsOf(plan, addDays(weekStart, -DAYS_IN_A_WEEK), lastWeek).at(-1)),
  ).sort(byStart);
}
