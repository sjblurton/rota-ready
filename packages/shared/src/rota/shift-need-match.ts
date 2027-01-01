import { Temporal } from 'temporal-polyfill';
import {
  closedBy,
  closedDayOn,
  firstOpeningTimeOn,
  shiftEndsAt,
  untilCloseEndsAt,
  type DepartmentClose,
} from './shift-times.js';
import { type Shift } from './shift.js';
import type { ShiftNeed } from './shift-need.js';
import { z } from 'zod';
import { receivedShiftSkipSchema, shiftSkipSchema } from './shift-rules.js';
import { localDateOf, zonedTimeToUtc } from '../time/week.js';

export const SHIFT_NEED_MATCH_MINUTES = 60;

const MATCH_WINDOW_MS = SHIFT_NEED_MATCH_MINUTES * 60_000;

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
  if (closedDayOn(localDate, departmentClose)?.closedBy === closedBy.specialDay) {
    return [];
  }
  const { timeZone } = departmentClose;
  const weekday = Temporal.PlainDate.from(localDate).dayOfWeek;
  return shiftNeeds
    .filter((shiftNeed) => shiftNeed.weekday === weekday)
    .flatMap((shiftNeed) => {
      const startTime = shiftNeed.startTime ?? firstOpeningTimeOn(localDate, departmentClose);
      if (startTime === null) {
        return [];
      }
      const startsAt = zonedTimeToUtc({ localDate, time: startTime, timeZone });
      const endsAt =
        shiftNeed.endTime === null
          ? untilCloseEndsAt(startsAt, departmentClose)
          : shiftEndsAt({ localDate, startTime, endTime: shiftNeed.endTime, timeZone });
      return [{ shiftNeed, date: localDate, startsAt, endsAt }];
    });
}

function msApart(a: Date, b: Date): number {
  return Math.abs(a.getTime() - b.getTime());
}

function endsMatch(need: ShiftNeedOnDate, shift: ShiftForShiftNeeds): boolean {
  if (need.shiftNeed.endTime === null && shift.untilClose) {
    return true;
  }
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

function peopleWantedBy(needs: ShiftNeedOnDate[]): number[] {
  return needs.flatMap((need, needIndex) => Array.from({ length: need.shiftNeed.headcount }, () => needIndex));
}

type MatchShiftNeedsArguments = {
  dates: string[];
  shiftNeeds: ShiftNeed[];
  shifts: ShiftForShiftNeeds[];
  departmentClose: DepartmentClose;
};

export function matchShiftNeeds({
  dates,
  shiftNeeds,
  shifts,
  departmentClose,
}: MatchShiftNeedsArguments): MatchedShiftNeed[] {
  const needs = dates.flatMap((date) => shiftNeedsOn(date, shiftNeeds, departmentClose));
  const needIndexOfPersonWanted = peopleWantedBy(needs);
  const peopleEachShiftCanBe = shifts.map((shift) =>
    needIndexOfPersonWanted
      .map((needIndex, personWanted) => ({ need: needs[needIndex], personWanted }))
      .flatMap(({ need, personWanted }) =>
        need && countsTowards(need, shift, departmentClose.timeZone)
          ? [{ personWanted, distance: distance(need, shift) }]
          : [],
      )
      .toSorted((a, b) => a.distance - b.distance)
      .map(({ personWanted }) => personWanted),
  );
  const shiftCountedAsPersonWanted = new Map<number, number>();

  function countShiftAsPersonWanted(shiftIndex: number, tried: Set<number>): boolean {
    const personsWanted = peopleEachShiftCanBe[shiftIndex] ?? [];
    for (const personWanted of personsWanted) {
      if (tried.has(personWanted)) {
        continue;
      }
      tried.add(personWanted);
      const countedShift = shiftCountedAsPersonWanted.get(personWanted);
      if (countedShift === undefined || countShiftAsPersonWanted(countedShift, tried)) {
        shiftCountedAsPersonWanted.set(personWanted, shiftIndex);
        return true;
      }
    }
    return false;
  }

  for (const shiftIndex of shifts.keys()) {
    countShiftAsPersonWanted(shiftIndex, new Set());
  }

  const needOfShift = new Map(
    [...shiftCountedAsPersonWanted].map(([personWanted, shiftIndex]) => [
      shiftIndex,
      needIndexOfPersonWanted[personWanted],
    ]),
  );
  return needs.map((need, needIndex) => ({
    ...need,
    shiftIds: shifts.filter((_, shiftIndex) => needOfShift.get(shiftIndex) === needIndex).map(({ id }) => id),
  }));
}

export function unmetShiftNeeds(week: MatchShiftNeedsArguments) {
  return matchShiftNeeds(week)
    .map(({ shiftIds, ...need }) => ({ ...need, short: need.shiftNeed.headcount - shiftIds.length }))
    .filter(({ date, short }) => short > 0 && !closedDayOn(date, week.departmentClose))
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.startsAt.getTime() - b.startsAt.getTime());
}

const shiftNeedCandidateSchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  reasons: z.array(shiftSkipSchema),
});

const shiftNeedShortfallSchema = z.object({
  shiftNeedId: z.uuid(),
  date: z.string(),
  role: z.string(),
  startTime: z.string(),
  endTime: z.string().nullable(),
  short: z.int().positive(),
  people: z.array(shiftNeedCandidateSchema),
});

export type ShiftNeedShortfall = z.infer<typeof shiftNeedShortfallSchema>;

export const shiftNeedShortfallListSchema = z.array(shiftNeedShortfallSchema);

const receivedCandidateSchema = shiftNeedCandidateSchema.extend({ reasons: z.array(receivedShiftSkipSchema) });

const receivedShortfallSchema = shiftNeedShortfallSchema.extend({ people: z.array(receivedCandidateSchema) });

export type ReceivedShiftNeedShortfall = z.infer<typeof receivedShortfallSchema>;

export const receivedShiftNeedShortfallListSchema = z.array(receivedShortfallSchema);
