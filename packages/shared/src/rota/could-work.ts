import { unavailableOn, type StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { addDays, zonedTimeToUtc } from '../time/week.js';
import { closedDayOn, lastClosingTimeOn, openingPeriodsOn, shiftEndsAt, type DepartmentClose } from './shift-times.js';

const MIDNIGHT = '00:00';
const END_OF_A_LATE_SHIFT_MS = 60 * 60 * 1000;

interface Block {
  startsAt: Date;
  endsAt: Date;
  isFromATime: boolean;
}

type CouldWorkArguments = { date: string; unavailable: StaffMemberUnavailable; departmentClose: DepartmentClose };

function blocksOn({ date, unavailable, departmentClose: { timeZone } }: CouldWorkArguments): Block[] {
  const at = (localDate: string, time: string) => zonedTimeToUtc({ localDate, time, timeZone });
  const taken = unavailableOn(date, unavailable);
  if (!taken) {
    return [];
  }
  const entries = taken.dates.length > 0 ? [{ startsAt: null, endsAt: null }] : taken.everyWeek;
  return entries.map(({ startsAt, endsAt }) => ({
    startsAt: at(date, startsAt ?? MIDNIGHT),
    endsAt: endsAt ? at(date, endsAt) : at(addDays(date, 1), MIDNIGHT),
    isFromATime: startsAt !== null,
  }));
}

function blocksAround(day: CouldWorkArguments) {
  const nextDay = { ...day, date: addDays(day.date, 1) };
  return [...blocksOn(day), ...blocksOn(nextDay)].toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

function freeFrom(opening: Date, blocks: Block[]) {
  let free = opening;
  for (const { startsAt, endsAt } of blocks) {
    if (startsAt <= free && endsAt > free) {
      free = endsAt;
    }
  }
  return free;
}

export function couldWorkOn(day: CouldWorkArguments): boolean {
  const { date, unavailable, departmentClose } = day;
  if (closedDayOn(date, departmentClose)) {
    return false;
  }
  const periods = openingPeriodsOn(date, departmentClose);
  if (periods.length === 0) {
    return !unavailableOn(date, unavailable)?.allDay;
  }
  const { timeZone } = departmentClose;
  const blocks = blocksAround(day);
  return periods.some(({ opensAt, closesAt }) => {
    const opening = zonedTimeToUtc({ localDate: date, time: opensAt, timeZone });
    const closing = shiftEndsAt({ localDate: date, startTime: opensAt, endTime: closesAt, timeZone });
    return freeFrom(opening, blocks) < closing;
  });
}

export function couldFinishLateOn(day: CouldWorkArguments): boolean {
  const closing = lastClosingTimeOn(day.date, day.departmentClose);
  if (!closing) {
    return false;
  }
  const lastHour = new Date(closing.getTime() - END_OF_A_LATE_SHIFT_MS);
  return blocksAround(day).every(
    ({ startsAt, endsAt, isFromATime }) =>
      endsAt <= lastHour || startsAt > closing || (!isFromATime && startsAt.getTime() === closing.getTime()),
  );
}
