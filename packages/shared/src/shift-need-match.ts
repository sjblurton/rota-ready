import { Temporal } from 'temporal-polyfill';
import {
  closedBy,
  closedDayOn,
  firstOpeningTimeOn,
  shiftEndsAt,
  untilCloseEndsAt,
  type DepartmentClose,
  type Shift,
} from './shift.js';
import type { ShiftNeed } from './shift-need.js';
import { localDateOf, zonedTimeToUtc } from './week.js';

const MATCH_WINDOW_MS = 60 * 60_000;

export type ShiftForShiftNeeds = Pick<Shift, 'id' | 'roleId' | 'startsAt' | 'endsAt' | 'untilClose'>;

export interface ShiftNeedOnDate {
  shiftNeed: ShiftNeed;
  date: string;
  startsAt: Date;
  endsAt: Date | null;
}

export interface MatchedShiftNeed extends ShiftNeedOnDate {
  shiftIds: string[];
}

export function shiftNeedsOn(
  localDate: string,
  shiftNeeds: ShiftNeed[],
  departmentClose: DepartmentClose,
): ShiftNeedOnDate[] {
  if (closedDayOn(localDate, departmentClose)?.closedBy === closedBy.specialDay) return [];
  const { timeZone } = departmentClose;
  const weekday = Temporal.PlainDate.from(localDate).dayOfWeek;
  return shiftNeeds
    .filter((shiftNeed) => shiftNeed.weekday === weekday)
    .flatMap((shiftNeed) => {
      const startTime = shiftNeed.startTime ?? firstOpeningTimeOn(localDate, departmentClose);
      if (startTime === null) return [];
      const startsAt = zonedTimeToUtc(localDate, startTime, timeZone);
      const endsAt =
        shiftNeed.endTime === null
          ? untilCloseEndsAt(startsAt, departmentClose)
          : shiftEndsAt(localDate, startTime, shiftNeed.endTime, timeZone);
      return [{ shiftNeed, date: localDate, startsAt, endsAt }];
    });
}

function msApart(a: Date, b: Date): number {
  return Math.abs(a.getTime() - b.getTime());
}

function endsMatch(need: ShiftNeedOnDate, shift: ShiftForShiftNeeds): boolean {
  if (need.shiftNeed.endTime === null && shift.untilClose) return true;
  return need.endsAt !== null && msApart(need.endsAt, new Date(shift.endsAt)) <= MATCH_WINDOW_MS;
}

function countsTowards(need: ShiftNeedOnDate, shift: ShiftForShiftNeeds, timeZone: string): boolean {
  const startsAt = new Date(shift.startsAt);
  return (
    shift.roleId === need.shiftNeed.roleId &&
    localDateOf(startsAt, timeZone) === need.date &&
    msApart(need.startsAt, startsAt) <= MATCH_WINDOW_MS &&
    endsMatch(need, shift)
  );
}

function distance(need: ShiftNeedOnDate, shift: ShiftForShiftNeeds): number {
  const endsApart = need.endsAt ? msApart(need.endsAt, new Date(shift.endsAt)) : 0;
  return msApart(need.startsAt, new Date(shift.startsAt)) + endsApart;
}

function seatsOf(needs: ShiftNeedOnDate[]): number[] {
  return needs.flatMap((need, needIndex) => Array.from({ length: need.shiftNeed.headcount }, () => needIndex));
}

export function matchShiftNeeds(
  dates: string[],
  shiftNeeds: ShiftNeed[],
  shifts: ShiftForShiftNeeds[],
  departmentClose: DepartmentClose,
): MatchedShiftNeed[] {
  const needs = dates.flatMap((date) => shiftNeedsOn(date, shiftNeeds, departmentClose));
  const seatNeeds = seatsOf(needs);
  const seatsByShift = shifts.map((shift) =>
    seatNeeds
      .map((needIndex, seat) => ({ need: needs[needIndex], seat }))
      .flatMap(({ need, seat }) =>
        need && countsTowards(need, shift, departmentClose.timeZone) ? [{ seat, distance: distance(need, shift) }] : [],
      )
      .sort((a, b) => a.distance - b.distance)
      .map(({ seat }) => seat),
  );
  const shiftInSeat = new Map<number, number>();

  function seatShift(shiftIndex: number, tried: Set<number>): boolean {
    for (const seat of seatsByShift[shiftIndex] ?? []) {
      if (tried.has(seat)) continue;
      tried.add(seat);
      const seated = shiftInSeat.get(seat);
      if (seated === undefined || seatShift(seated, tried)) {
        shiftInSeat.set(seat, shiftIndex);
        return true;
      }
    }
    return false;
  }

  shifts.forEach((_, shiftIndex) => seatShift(shiftIndex, new Set()));

  const needOfShift = new Map([...shiftInSeat].map(([seat, shiftIndex]) => [shiftIndex, seatNeeds[seat]]));
  return needs.map((need, needIndex) => ({
    ...need,
    shiftIds: shifts.filter((_, shiftIndex) => needOfShift.get(shiftIndex) === needIndex).map(({ id }) => id),
  }));
}
