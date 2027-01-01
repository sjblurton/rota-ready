export type TimeMark = 'free' | 'working' | 'overlaps' | 'unavailable' | 'blocked';

export type MarkOf = (time: string) => TimeMark;

export const NO_HOUR = '';

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));

export const minutesOfHour = ['00', '15', '30', '45'];

const NEXT_DAY_SUFFIX = '+';

export type HourOption = { value: string; hour: string; nextDay: boolean };

function startOf(runsFrom = '') {
  const [hour = '', minutes = ''] = /^\d\d:\d\d$/.test(runsFrom) ? runsFrom.split(':') : [];
  return { hour, minutes };
}

function startsMidHour(runsFrom: string | undefined) {
  const { hour, minutes } = startOf(runsFrom);
  return hour !== '' && minutes !== '00';
}

export function hourOptions(runsFrom?: string): HourOption[] {
  const { hour: first } = startOf(runsFrom);
  const start = hours.indexOf(first);
  const ordered = start === -1 ? hours : [...hours.slice(start), ...hours.slice(0, start)];
  const options = ordered.map((hour) => ({ value: hour, hour, nextDay: hour < first }));
  return startsMidHour(runsFrom)
    ? [...options, { value: `${first}${NEXT_DAY_SUFFIX}`, hour: first, nextDay: true }]
    : options;
}

type IsNextDayTimeArguments = { time: string; runsFrom: string | undefined };

export function isNextDayTime({ time, runsFrom }: IsNextDayTimeArguments): boolean {
  return runsFrom !== undefined && time < runsFrom;
}

export function hourOfOption(value: string): string {
  return value.endsWith(NEXT_DAY_SUFFIX) ? value.slice(0, -NEXT_DAY_SUFFIX.length) : value;
}

export function selectedHourOption({ time, runsFrom }: IsNextDayTimeArguments): string {
  const { hour } = splitTime(time);
  const isSecondStartHour =
    startsMidHour(runsFrom) && hour === startOf(runsFrom).hour && isNextDayTime({ time, runsFrom });
  return isSecondStartHour ? `${hour}${NEXT_DAY_SUFFIX}` : hour;
}

export function markOfOption(option: HourOption, runsFrom: string | undefined, markOf: MarkOf | undefined): MarkOf {
  return (time) => {
    const isInStartHour = startsMidHour(runsFrom) && option.hour === startOf(runsFrom).hour;
    if (isInStartHour && time.startsWith(`${option.hour}:`) && isNextDayTime({ time, runsFrom }) !== option.nextDay) {
      return 'blocked';
    }
    return markOf?.(time) ?? 'free';
  };
}

export function splitTime(value: string): { hour: string; minutes: string } {
  if (!value) {
    return { hour: NO_HOUR, minutes: minutesOfHour[0] ?? '00' };
  }
  const [hour = NO_HOUR, minutes = '00'] = value.split(':', 2);
  return { hour, minutes };
}

type MarkOfMinutesArguments = { hour: string; minutes: string; markOf: MarkOf | undefined };

export function markOfMinutes({ hour, minutes, markOf }: MarkOfMinutesArguments): TimeMark {
  if (hour === NO_HOUR) {
    return 'free';
  }
  return markOf?.(`${hour}:${minutes}`) ?? 'free';
}

export function isPickable(mark: TimeMark): boolean {
  return mark !== 'working' && mark !== 'overlaps' && mark !== 'blocked';
}

export function markOfHour(hour: string, markOf: MarkOf | undefined): TimeMark {
  const marks = new Set(minutesOfHour.map((minutes) => markOfMinutes({ hour, minutes, markOf })));
  if (marks.has('free')) {
    return 'free';
  }
  if (marks.has('unavailable')) {
    return 'unavailable';
  }
  if (marks.has('working')) {
    return 'working';
  }
  return marks.has('overlaps') ? 'overlaps' : 'blocked';
}

export function minutesToKeep({ hour, minutes, markOf }: MarkOfMinutesArguments): string {
  if (isPickable(markOfMinutes({ hour, minutes, markOf }))) {
    return minutes;
  }
  const marked = (other: string) => markOfMinutes({ hour, minutes: other, markOf });
  return (
    minutesOfHour.find((other) => marked(other) === 'free') ??
    minutesOfHour.find((other) => isPickable(marked(other))) ??
    minutes
  );
}
