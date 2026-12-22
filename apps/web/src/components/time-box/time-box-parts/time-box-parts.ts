export type TimeMark = 'free' | 'working' | 'overlaps' | 'unavailable' | 'blocked';

export type MarkOf = (time: string) => TimeMark;

export const NO_HOUR = '';

export const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));

export const minutesOfHour = ['00', '15', '30', '45'];

export function hoursFrom(firstHour = ''): string[] {
  const first = hours.indexOf(firstHour);
  if (first === -1) {
    return hours;
  }
  return [...hours.slice(first), ...hours.slice(0, first)];
}

export function isNextDay(hour: string, firstHour: string | undefined): boolean {
  return firstHour !== undefined && hours.includes(firstHour) && hour < firstHour;
}

export function splitTime(value: string): { hour: string; minutes: string } {
  if (!value) {
    return { hour: NO_HOUR, minutes: minutesOfHour[0] ?? '00' };
  }
  const [hour = NO_HOUR, minutes = '00'] = value.split(':', 2);
  return { hour, minutes };
}

export function markOfMinutes(hour: string, minutes: string, markOf: MarkOf | undefined): TimeMark {
  if (hour === NO_HOUR) {
    return 'free';
  }
  return markOf?.(`${hour}:${minutes}`) ?? 'free';
}

export function isPickable(mark: TimeMark): boolean {
  return mark !== 'working' && mark !== 'overlaps' && mark !== 'blocked';
}

export function markOfHour(hour: string, markOf: MarkOf | undefined): TimeMark {
  const marks = new Set(minutesOfHour.map((minutes) => markOfMinutes(hour, minutes, markOf)));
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

type MinutesToKeepArguments = { hour: string; minutes: string; markOf: MarkOf | undefined };

export function minutesToKeep({ hour, minutes, markOf }: MinutesToKeepArguments): string {
  if (isPickable(markOfMinutes(hour, minutes, markOf))) {
    return minutes;
  }
  const marked = (other: string) => markOfMinutes(hour, other, markOf);
  return (
    minutesOfHour.find((other) => marked(other) === 'free') ??
    minutesOfHour.find((other) => isPickable(marked(other))) ??
    minutes
  );
}
