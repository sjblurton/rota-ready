import { formatTime, quarterHourTimes, shiftEndsAt, zonedTimeToUtc, type Interval } from '@rota-ready/shared';

const QUARTER_HOUR_MS = 15 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const QUARTER_HOURS = quarterHourTimes();

export const timeState = { free: 'free', working: 'working', unavailable: 'unavailable' } as const;

export type TimeState = (typeof timeState)[keyof typeof timeState];

export interface DayOfStaffMember {
  date: string;
  timeZone: string;
  shifts: Interval[];
  unavailableTimes: { startsAt: string | null; endsAt: string | null }[];
}

function overlap(a: Interval, b: Interval) {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

function unavailableIntervals({ date, timeZone, unavailableTimes }: DayOfStaffMember): Interval[] {
  return unavailableTimes.map(({ startsAt, endsAt }) => ({
    startsAt: zonedTimeToUtc({ localDate: date, time: startsAt ?? '00:00', timeZone }),
    endsAt: endsAt
      ? zonedTimeToUtc({ localDate: date, time: endsAt, timeZone })
      : new Date(zonedTimeToUtc({ localDate: date, time: '00:00', timeZone }).getTime() + DAY_MS),
  }));
}

function stateOfInterval(interval: Interval, day: DayOfStaffMember): TimeState {
  if (day.shifts.some((shift) => overlap(shift, interval))) {
    return timeState.working;
  }
  if (unavailableIntervals(day).some((unavailable) => overlap(unavailable, interval))) {
    return timeState.unavailable;
  }
  return timeState.free;
}

export function startTimeState(time: string, day: DayOfStaffMember): TimeState {
  const startsAt = zonedTimeToUtc({ localDate: day.date, time, timeZone: day.timeZone });
  return stateOfInterval({ startsAt, endsAt: new Date(startsAt.getTime() + QUARTER_HOUR_MS) }, day);
}

type EndTimeStateArguments = { startTime: string; time: string; day: DayOfStaffMember };

export function endTimeState({ startTime, time, day }: EndTimeStateArguments): TimeState {
  if (!QUARTER_HOURS.includes(startTime)) {
    const endsAt = zonedTimeToUtc({ localDate: day.date, time, timeZone: day.timeZone });
    return stateOfInterval({ startsAt: new Date(endsAt.getTime() - QUARTER_HOUR_MS), endsAt }, day);
  }
  const startsAt = zonedTimeToUtc({ localDate: day.date, time: startTime, timeZone: day.timeZone });
  const endsAt = shiftEndsAt({ localDate: day.date, startTime, endTime: time, timeZone: day.timeZone });
  return stateOfInterval({ startsAt, endsAt }, day);
}

export interface TimeRange {
  from: string;
  to: string;
}

export function workingRanges({ date, timeZone, shifts }: DayOfStaffMember): TimeRange[] {
  const startsAt = zonedTimeToUtc({ localDate: date, time: '00:00', timeZone });
  const wholeDay = { startsAt, endsAt: new Date(startsAt.getTime() + DAY_MS) };
  return shifts
    .filter((shift) => overlap(shift, wholeDay))
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((shift) => ({
      from: formatTime(shift.startsAt, { timeZone }),
      to: formatTime(shift.endsAt, { timeZone }),
    }));
}

export function unavailableRanges({ unavailableTimes }: DayOfStaffMember): TimeRange[] {
  return unavailableTimes.map(({ startsAt, endsAt }) => ({ from: startsAt ?? '00:00', to: endsAt ?? '24:00' }));
}
