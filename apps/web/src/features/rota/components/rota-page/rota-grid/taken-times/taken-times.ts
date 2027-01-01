import {
  addDays,
  formatTime,
  quarterHourTimes,
  shiftEndsAt,
  wholeDaysOf,
  zonedTimeToUtc,
  type Interval,
} from '@rota-ready/shared';

const QUARTER_HOUR_MS = 15 * 60_000;
const QUARTER_HOURS = quarterHourTimes();

export const timeState = { free: 'free', working: 'working', unavailable: 'unavailable' } as const;

export type TimeState = (typeof timeState)[keyof typeof timeState];

export interface DayOfStaffMember {
  date: string;
  timeZone: string;
  shifts: Interval[];
  unavailableTimes: UnavailableTime[];
  nextDayUnavailableTimes: UnavailableTime[];
}

type UnavailableTime = { startsAt: string | null; endsAt: string | null };

function overlap(a: Interval, b: Interval) {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

type IntervalOfArguments = { date: string; timeZone: string; time: UnavailableTime };

function intervalOf({ date, timeZone, time }: IntervalOfArguments): Interval {
  const wholeDay = wholeDaysOf({ firstDate: date, lastDate: date, timeZone });
  return {
    startsAt: time.startsAt ? zonedTimeToUtc({ localDate: date, time: time.startsAt, timeZone }) : wholeDay.startsAt,
    endsAt: time.endsAt ? zonedTimeToUtc({ localDate: date, time: time.endsAt, timeZone }) : wholeDay.endsAt,
  };
}

function unavailableIntervals({ date, timeZone, unavailableTimes, nextDayUnavailableTimes }: DayOfStaffMember) {
  const nextDate = addDays(date, 1);
  return [
    ...unavailableTimes.map((time) => intervalOf({ date, timeZone, time })),
    ...nextDayUnavailableTimes.map((time) => intervalOf({ date: nextDate, timeZone, time })),
  ];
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

export function startTimeState(time: string, day: DayOfStaffMember, endsAt?: Date | null): TimeState {
  const startsAt = zonedTimeToUtc({ localDate: day.date, time, timeZone: day.timeZone });
  return stateOfInterval({ startsAt, endsAt: endsAt ?? new Date(startsAt.getTime() + QUARTER_HOUR_MS) }, day);
}

function firstMomentAfterUnavailable(moment: Date, day: DayOfStaffMember): Date {
  const containing = unavailableIntervals(day).find(
    (unavailable) => unavailable.startsAt <= moment && moment < unavailable.endsAt,
  );
  return containing ? firstMomentAfterUnavailable(containing.endsAt, day) : moment;
}

type EndTimeStateArguments = { startTime: string; time: string; day: DayOfStaffMember };

export function endTimeState({ startTime, time, day }: EndTimeStateArguments): TimeState {
  if (!QUARTER_HOURS.includes(startTime)) {
    return timeState.free;
  }
  const startsAt = zonedTimeToUtc({ localDate: day.date, time: startTime, timeZone: day.timeZone });
  const endsAt = shiftEndsAt({ localDate: day.date, startTime, endTime: time, timeZone: day.timeZone });
  if (stateOfInterval({ startsAt, endsAt }, day) === timeState.working) {
    return timeState.working;
  }
  const lastQuarter = { startsAt: new Date(endsAt.getTime() - QUARTER_HOUR_MS), endsAt };
  const isEndInUnavailable = stateOfInterval(lastQuarter, day) === timeState.unavailable;
  const isRunningThroughUnavailable = unavailableIntervals(day).some((unavailable) =>
    overlap(unavailable, { startsAt: firstMomentAfterUnavailable(startsAt, day), endsAt }),
  );
  return isEndInUnavailable || isRunningThroughUnavailable ? timeState.unavailable : timeState.free;
}

type TimesToKeepArguments = {
  startTime: string;
  endTime: string;
  untilClose: boolean;
  day: DayOfStaffMember;
  closesAfter: (startTime: string) => Date | null;
};

export function timesToKeep({ startTime, endTime, untilClose, day, closesAfter }: TimesToKeepArguments) {
  const isStartTaken =
    QUARTER_HOURS.includes(startTime) &&
    startTimeState(startTime, day, untilClose ? closesAfter(startTime) : null) === timeState.working;
  if (isStartTaken) {
    return { startTime: '', endTime: '' };
  }
  const isEndTaken =
    !untilClose &&
    QUARTER_HOURS.includes(endTime) &&
    endTimeState({ startTime, time: endTime, day }) === timeState.working;
  return { startTime, endTime: isEndTaken ? '' : endTime };
}

export interface TimeRange {
  from: string;
  to: string;
}

export function workingRanges({ date, timeZone, shifts }: DayOfStaffMember): TimeRange[] {
  const wholeDay = wholeDaysOf({ firstDate: date, lastDate: date, timeZone });
  return shifts
    .filter((shift) => overlap(shift, wholeDay))
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((shift) => ({
      from: formatTime(shift.startsAt, { timeZone }),
      to: formatTime(shift.endsAt, { timeZone }),
    }));
}

export function unavailableRanges({ unavailableTimes }: DayOfStaffMember): TimeRange[] {
  const ranges = unavailableTimes
    .filter(({ startsAt, endsAt }) => startsAt !== null || endsAt !== null)
    .map(({ startsAt, endsAt }) => ({ from: startsAt ?? '00:00', to: endsAt ?? '24:00' }))
    .toSorted((a, b) => a.from.localeCompare(b.from));
  const merged: TimeRange[] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.from <= last.to) {
      last.to = range.to > last.to ? range.to : last.to;
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}
