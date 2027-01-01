import { Temporal } from 'temporal-polyfill';
import { daysBetween, localDateOf } from './week.js';

export interface DateTimeFormatOptions {
  timeZone: string;
  locale?: string;
}

const DEFAULT_LOCALE = 'en-GB';

export function formatTime(instant: Date, { timeZone, locale = DEFAULT_LOCALE }: DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);
}

export function formatDate(instant: Date, { timeZone, locale = DEFAULT_LOCALE }: DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(instant);
}

export interface ShiftTimeParts {
  start: string;
  end: string;
  extraDays: number;
}

export function shiftTimeParts(startsAt: Date, endsAt: Date, options: DateTimeFormatOptions): ShiftTimeParts {
  return {
    start: formatTime(startsAt, options),
    end: formatTime(endsAt, options),
    extraDays: daysBetween({
      from: localDateOf(startsAt, options.timeZone),
      to: localDateOf(endsAt, options.timeZone),
    }),
  };
}

export function formatShiftTimes(startsAt: Date, endsAt: Date, options: DateTimeFormatOptions): string {
  const { start, end, extraDays } = shiftTimeParts(startsAt, endsAt, options);
  const range = `${start}–${end}`;
  return extraDays > 0 ? `${range} (+${extraDays})` : range;
}

export interface ShownShiftTimes {
  startsAt: Date;
  endsAt: Date;
  untilClose: boolean;
}

export interface ShownShiftTimesFormatOptions extends DateTimeFormatOptions {
  formatUntilClose: (startTime: string) => string;
}

export function formatShownShiftTimes(
  { startsAt, endsAt, untilClose }: ShownShiftTimes,
  { formatUntilClose, ...options }: ShownShiftTimesFormatOptions,
): string {
  return untilClose ? formatUntilClose(formatTime(startsAt, options)) : formatShiftTimes(startsAt, endsAt, options);
}

interface ShownShiftTimePartsArguments extends DateTimeFormatOptions {
  close: string;
}

export function shownShiftTimeParts(
  { startsAt, endsAt, untilClose }: ShownShiftTimes,
  { close, ...options }: ShownShiftTimePartsArguments,
): Pick<ShiftTimeParts, 'start' | 'end'> {
  const { start, end } = shiftTimeParts(startsAt, endsAt, options);
  return { start, end: untilClose ? close : end };
}

export function formatPreviousShiftTimes(
  previous: ShownShiftTimes,
  currentStartsAt: Date,
  options: ShownShiftTimesFormatOptions,
): string {
  const times = formatShownShiftTimes(previous, options);
  const isSameDay = localDateOf(previous.startsAt, options.timeZone) === localDateOf(currentStartsAt, options.timeZone);
  return isSameDay ? times : `${formatDate(previous.startsAt, options)}, ${times}`;
}

function formatLocalDateWith(localDate: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, { timeZone: 'UTC', ...options }).format(
    new Date(`${localDate}T12:00:00Z`),
  );
}

export function formatLocalDate(localDate: string, { withYear = false } = {}): string {
  return formatLocalDateWith(localDate, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(withYear && { year: 'numeric' }),
  });
}

const MONTHS_AHEAD_BEFORE_YEAR_SHOWN = 10;

type NeedsYearArguments = { localDate: string; today: string };

function needsYear({ localDate, today }: NeedsYearArguments): boolean {
  const date = Temporal.PlainDate.from(localDate);
  const from = Temporal.PlainDate.from(today);
  const yearShownAfter = from.add({ months: MONTHS_AHEAD_BEFORE_YEAR_SHOWN });
  return date.year > from.year && Temporal.PlainDate.compare(date, yearShownAfter) > 0;
}

export interface LocalDateRange {
  firstDate: string;
  lastDate: string;
}

export function formatLocalDateRange(
  { firstDate, lastDate }: LocalDateRange,
  { today }: { today: string },
): { first: string; last: string } {
  const shouldShowYear = needsYear({ localDate: firstDate, today }) || needsYear({ localDate: lastDate, today });
  return {
    first: formatLocalDate(firstDate, { withYear: shouldShowYear }),
    last: formatLocalDate(lastDate, { withYear: shouldShowYear }),
  };
}

export function formatWeekRange(weekStart: string, { today }: { today: string }): { first: string; last: string } {
  const firstDate = Temporal.PlainDate.from(weekStart);
  const lastDate = firstDate.add({ days: 6 });
  const last = lastDate.toString();
  const shouldShowYear = lastDate.year < Temporal.PlainDate.from(today).year || needsYear({ localDate: last, today });
  return {
    first: firstDate.month === lastDate.month ? formatDayOfMonth(weekStart) : formatYearlyDate(weekStart),
    last: shouldShowYear ? `${formatYearlyDate(last)} ${formatYear(last)}` : formatYearlyDate(last),
  };
}

export function formatShortWeekday(localDate: string): string {
  return formatLocalDateWith(localDate, { weekday: 'short' });
}

export function formatLongWeekday(localDate: string): string {
  return formatLocalDateWith(localDate, { weekday: 'long' });
}

export function formatDayOfMonth(localDate: string): string {
  return formatLocalDateWith(localDate, { day: 'numeric' });
}

export function formatYearlyDate(localDate: string): string {
  return formatLocalDateWith(localDate, { day: 'numeric', month: 'short' });
}

export function formatYear(localDate: string): string {
  return formatLocalDateWith(localDate, { year: 'numeric' });
}
