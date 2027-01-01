import { unavailableClashesOf, type StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { addDays, zonedTimeToUtc } from '../time/week.js';
import { QUARTER_HOUR_MINUTES } from '../time/wall-clock-time.js';
import { closedDayOn, lastClosingTimeOn, openingPeriodsOn, shiftEndsAt, type DepartmentClose } from './shift-times.js';

const MIDNIGHT = '00:00';
const MINUTE_MS = 60 * 1000;
const QUARTER_HOUR_MS = QUARTER_HOUR_MINUTES * MINUTE_MS;
const END_OF_A_LATE_SHIFT_MS = 60 * MINUTE_MS;

type CouldWorkArguments = { date: string; unavailable: StaffMemberUnavailable; departmentClose: DepartmentClose };

const midnightStarting = (date: string, { timeZone }: DepartmentClose) =>
  zonedTimeToUtc({ localDate: date, time: MIDNIGHT, timeZone });

function openTimesOn(date: string, departmentClose: DepartmentClose) {
  const { timeZone } = departmentClose;
  const periods = openingPeriodsOn(date, departmentClose);
  if (periods.length === 0) {
    return [
      {
        opening: midnightStarting(date, departmentClose),
        closing: midnightStarting(addDays(date, 1), departmentClose),
      },
    ];
  }
  return periods.map(({ opensAt, closesAt }) => ({
    opening: zonedTimeToUtc({ localDate: date, time: opensAt, timeZone }),
    closing: shiftEndsAt({ localDate: date, startTime: opensAt, endTime: closesAt, timeZone }),
  }));
}

export function couldWorkOn({ date, unavailable, departmentClose }: CouldWorkArguments): boolean {
  if (closedDayOn(date, departmentClose)) {
    return false;
  }
  const { timeZone } = departmentClose;
  const dayEnds = midnightStarting(addDays(date, 1), departmentClose);
  return openTimesOn(date, departmentClose).some(({ opening, closing }) => {
    const lastStart = Math.min(closing.getTime(), dayEnds.getTime()) - QUARTER_HOUR_MS;
    for (let start = opening.getTime(); start <= lastStart; start += QUARTER_HOUR_MS) {
      const shortestShift = { startsAt: new Date(start), endsAt: new Date(start + QUARTER_HOUR_MS) };
      if (unavailableClashesOf(shortestShift, unavailable, timeZone).length === 0) {
        return true;
      }
    }
    return false;
  });
}

export function couldFinishLateOn({ date, unavailable, departmentClose }: CouldWorkArguments): boolean {
  const closing = lastClosingTimeOn(date, departmentClose);
  if (!closing) {
    return false;
  }
  const { timeZone } = departmentClose;
  const dayEnds = midnightStarting(addDays(date, 1), departmentClose);
  const startsAt = new Date(Math.min(closing.getTime() - END_OF_A_LATE_SHIFT_MS, dayEnds.getTime() - QUARTER_HOUR_MS));
  const isClosingAtMidnight = closing.getTime() === dayEnds.getTime();
  const endsAt = isClosingAtMidnight ? closing : new Date(closing.getTime() + MINUTE_MS);
  return unavailableClashesOf({ startsAt, endsAt }, unavailable, timeZone).length === 0;
}
