export type TimeMark = 'free' | 'working' | 'unavailable';

export type MarkOf = (time: string) => TimeMark;

export const NO_HOUR = '';

export const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));

export const minutesOfHour = ['00', '15', '30', '45'];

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

export function markOfHour(hour: string, markOf: MarkOf | undefined): TimeMark {
  const marks = minutesOfHour.map((minutes) => markOfMinutes(hour, minutes, markOf));
  if (marks.every((mark) => mark === 'working')) {
    return 'working';
  }
  if (marks.every((mark) => mark === 'unavailable')) {
    return 'unavailable';
  }
  return 'free';
}

type MinutesToKeepArguments = { hour: string; minutes: string; markOf: MarkOf | undefined };

export function minutesToKeep({ hour, minutes, markOf }: MinutesToKeepArguments): string {
  if (markOfMinutes(hour, minutes, markOf) !== 'working') {
    return minutes;
  }
  return minutesOfHour.find((other) => markOfMinutes(hour, other, markOf) !== 'working') ?? minutes;
}
