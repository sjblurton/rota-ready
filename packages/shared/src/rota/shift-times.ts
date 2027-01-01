import { formatTime } from '../time/date-time.js';
import type { DepartmentSpecialDayRule } from '../venue/special-day.js';
import { specialDayOn } from '../venue/special-day-rule.js';
import { validationMessage, type ValidationMessageKey } from '../system/validation.js';
import { QUARTER_HOUR_MINUTES, WALL_CLOCK_TIME } from '../time/wall-clock-time.js';
import { addDays, isLocalDate, localDateOf, zonedTimeToUtc, zonedTimeToUtcWhenAmbiguous } from '../time/week.js';
import type { DepartmentCloses } from './department-closes.js';

export const MAX_SHIFT_HOURS = 16;

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

type ShiftEndsAtArguments = {
  localDate: string;
  startTime: string;
  endTime: string;
  timeZone: string;
};

export function shiftEndsAt({ localDate, startTime, endTime, timeZone }: ShiftEndsAtArguments): Date {
  const startsAt = zonedTimeToUtc({ localDate, time: startTime, timeZone });
  const nextDay = zonedTimeToUtc({ localDate: addDays(localDate, 1), time: endTime, timeZone });
  const sameDay = [
    zonedTimeToUtcWhenAmbiguous({ localDate, time: endTime, timeZone, disambiguation: 'earlier' }),
    zonedTimeToUtcWhenAmbiguous({ localDate, time: endTime, timeZone, disambiguation: 'later' }),
  ];
  return sameDay.find((endsAt) => endsAt > startsAt) ?? nextDay;
}

interface ClosePeriod {
  opensAt: string;
  closesAt: string;
}

export interface DepartmentClose {
  timeZone: string;
  periods: (ClosePeriod & { weekday: number })[];
  specialDays: DepartmentSpecialDayRule[];
  closeDownMinutes: number;
}

function isoWeekdayOf(localDate: string): number {
  return new Date(`${localDate}T12:00:00Z`).getUTCDay() || 7;
}

function specialDayPeriodsOn(localDate: string, { specialDays }: DepartmentClose): ClosePeriod[] | null {
  const specialDay = specialDayOn(localDate, specialDays);
  if (!specialDay || specialDay.keepsUsualHours) {
    return null;
  }
  return specialDay.periods;
}

function usualPeriodsOn(localDate: string, { periods }: DepartmentClose): ClosePeriod[] {
  return periods.filter(({ weekday }) => weekday === isoWeekdayOf(localDate));
}

function periodsKey(periods: ClosePeriod[]): string {
  return periods
    .map(({ opensAt, closesAt }) => `${opensAt}-${closesAt}`)
    .toSorted()
    .join(',');
}

export function specialDayIn(localDate: string, departmentClose: DepartmentClose) {
  const specialDay = specialDayOn(localDate, departmentClose.specialDays);
  if (!specialDay) {
    return null;
  }
  const periods = specialDayPeriodsOn(localDate, departmentClose) ?? [];
  const isUsual = periodsKey(periods) === periodsKey(usualPeriodsOn(localDate, departmentClose));
  return { name: specialDay.note ?? null, changedPeriods: isUsual ? [] : periods };
}

export function openingPeriodsOn(localDate: string, departmentClose: DepartmentClose): ClosePeriod[] {
  return specialDayPeriodsOn(localDate, departmentClose) ?? usualPeriodsOn(localDate, departmentClose);
}

export function firstOpeningTimeOn(localDate: string, departmentClose: DepartmentClose): string | null {
  const opensAt = openingPeriodsOn(localDate, departmentClose).map((period) => period.opensAt);
  return opensAt.toSorted()[0] ?? null;
}

export function lastClosingTimeOn(localDate: string, departmentClose: DepartmentClose): Date | null {
  const { timeZone } = departmentClose;
  const closingTimes = openingPeriodsOn(localDate, departmentClose).map(({ opensAt, closesAt }) =>
    shiftEndsAt({ localDate, startTime: opensAt, endTime: closesAt, timeZone }),
  );
  return closingTimes.toSorted((a, b) => b.getTime() - a.getTime())[0] ?? null;
}

export const closedBy = { specialDay: 'specialDay', usualWeek: 'usualWeek' } as const;

export type ClosedDay =
  { closedBy: typeof closedBy.specialDay } | { closedBy: typeof closedBy.usualWeek; weekday: number };

export function closedDayOn(localDate: string, departmentClose: DepartmentClose): ClosedDay | null {
  const specialDayPeriods = specialDayPeriodsOn(localDate, departmentClose);
  if (specialDayPeriods) {
    return specialDayPeriods.length === 0 ? { closedBy: closedBy.specialDay } : null;
  }
  const hasOpeningHours = departmentClose.periods.length > 0;
  const weekday = isoWeekdayOf(localDate);
  const doesOpenThatWeekday = departmentClose.periods.some((period) => period.weekday === weekday);
  return hasOpeningHours && !doesOpenThatWeekday ? { closedBy: closedBy.usualWeek, weekday } : null;
}

type HasShiftStartedArguments = { date: string; startTime: string };

export function hasShiftStarted({ date, startTime }: HasShiftStartedArguments, timeZone: string, now: Date): boolean {
  if (!isLocalDate(date) || !WALL_CLOCK_TIME.test(startTime)) {
    return false;
  }
  return zonedTimeToUtc({ localDate: date, time: startTime, timeZone }) <= now;
}

export function closesOn(localDate: string, departmentClose: DepartmentClose): Date[] {
  const { timeZone } = departmentClose;
  const dayStarts = zonedTimeToUtc({ localDate, time: '00:00', timeZone });
  return [addDays(localDate, -1), localDate]
    .flatMap((date) =>
      openingPeriodsOn(date, departmentClose).map(({ opensAt, closesAt }) =>
        shiftEndsAt({ localDate: date, startTime: opensAt, endTime: closesAt, timeZone }),
      ),
    )
    .filter((closesAt) => closesAt > dayStarts)
    .toSorted((a, b) => a.getTime() - b.getTime());
}

function endAfterFirstClose(startsAt: Date, closesAt: Date[], closeDownMinutes: number): Date | null {
  const close = closesAt.find((closeAt) => closeAt > startsAt);
  return close ? new Date(close.getTime() + closeDownMinutes * MINUTE_MS) : null;
}

export function untilCloseEndsAt(startsAt: Date, departmentClose: DepartmentClose): Date | null {
  const startDate = localDateOf(startsAt, departmentClose.timeZone);
  return endAfterFirstClose(startsAt, closesOn(startDate, departmentClose), departmentClose.closeDownMinutes);
}

export interface WeekCloses extends Omit<DepartmentCloses, 'departmentId'> {
  timeZone: string;
}

function closesOfDay(localDate: string, weekCloses: WeekCloses) {
  return weekCloses.days.find(({ date }) => date === localDate);
}

export function untilCloseEndIn(startsAt: Date, weekCloses: WeekCloses): Date | null {
  const day = closesOfDay(localDateOf(startsAt, weekCloses.timeZone), weekCloses);
  const closesAt = (day?.closesAt ?? []).map((closeAt) => new Date(closeAt));
  return endAfterFirstClose(startsAt, closesAt, weekCloses.closeDownMinutes);
}

export function closedDayIn(localDate: string, weekCloses: WeekCloses): ClosedDay | null {
  return closesOfDay(localDate, weekCloses)?.closedDay ?? null;
}

export function latestShiftEnd(closesAt: Date[], closeDownMinutes: number): Date | null {
  const lastClose = closesAt.at(-1);
  return lastClose ? new Date(lastClose.getTime() + closeDownMinutes * MINUTE_MS) : null;
}

type ShiftRunningPastClose = { startsAt: Date; endsAt: Date; untilClose: boolean };

export function closeRunPastIn(shift: ShiftRunningPastClose, weekCloses: WeekCloses): Date | null {
  const day = closesOfDay(localDateOf(shift.startsAt, weekCloses.timeZone), weekCloses);
  if (!day || day.closedDay || shift.untilClose) {
    return null;
  }
  const closesAt = day.closesAt.map((closeAt) => new Date(closeAt));
  const latestEnd = latestShiftEnd(closesAt, weekCloses.closeDownMinutes);
  return latestEnd && shift.endsAt > latestEnd ? (closesAt.at(-1) ?? null) : null;
}

type ShiftTimesOneWeekLaterArguments = { startsAt: Date; endsAt: Date };

export function shiftTimesOneWeekLater(
  { startsAt, endsAt }: ShiftTimesOneWeekLaterArguments,
  timeZone: string,
): { startsAt: Date; endsAt: Date } {
  const localDate = addDays(localDateOf(startsAt, timeZone), 7);
  const startTime = formatTime(startsAt, { timeZone });
  const endTime = formatTime(endsAt, { timeZone });
  return {
    startsAt: zonedTimeToUtc({ localDate, time: startTime, timeZone }),
    endsAt: shiftEndsAt({ localDate, startTime, endTime, timeZone }),
  };
}

export function shiftTimesIssue(startsAt: Date, endsAt: Date): ValidationMessageKey | null {
  const lengthMs = endsAt.getTime() - startsAt.getTime();
  if (lengthMs <= 0) {
    return validationMessage.shiftEndsBeforeStart;
  }
  if (lengthMs > MAX_SHIFT_HOURS * HOUR_MS) {
    return validationMessage.shiftTooLong;
  }
  return null;
}

const QUARTER_HOURS_PER_DAY = (24 * 60) / QUARTER_HOUR_MINUTES;

const pad = (value: number) => String(value).padStart(2, '0');

function quarterHourTime(quarterHour: number): string {
  const minutes = (quarterHour % QUARTER_HOURS_PER_DAY) * QUARTER_HOUR_MINUTES;
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function quarterHourTimes(): string[] {
  return Array.from({ length: QUARTER_HOURS_PER_DAY }, (_, quarterHour) => quarterHourTime(quarterHour));
}

export interface EndTimeOption {
  time: string;
  nextDay: boolean;
  lengthMinutes: number | null;
}

export function endTimeOptions(startTime: string): EndTimeOption[] {
  const times = quarterHourTimes();
  const startQuarterHour = times.indexOf(startTime);
  if (startQuarterHour === -1) {
    return times.map((time) => ({ time, nextDay: false, lengthMinutes: null }));
  }
  return Array.from({ length: QUARTER_HOURS_PER_DAY - 1 }, (_, index) => {
    const quarterHoursOn = index + 1;
    const quarterHour = startQuarterHour + quarterHoursOn;
    return {
      time: quarterHourTime(quarterHour),
      nextDay: quarterHour >= QUARTER_HOURS_PER_DAY,
      lengthMinutes: quarterHoursOn * QUARTER_HOUR_MINUTES,
    };
  });
}
