import {
  closedDayOn,
  closesOn,
  shiftTimesIssue,
  specialDayIn,
  untilCloseEndsAt,
  weekDays,
  type DepartmentClose,
} from '@rota-ready/shared';
import type { Prisma, Shift, Venue } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findCloseDownMinutes } from '#src/modules/departments/department-data.js';
import { lockActiveStaffMembersUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { findOpeningPeriods } from '#src/modules/opening-hours/opening-hours-data.js';
import { findSpecialDayCloses } from '#src/modules/special-days/special-day-data.js';
import { findVenue } from '#src/modules/venues/venue-data.js';
import {
  findOverlappingShift,
  findUntilCloseShiftsStartingAfter,
  moveShiftEnd,
  type HoursOwner,
} from '#src/modules/shifts/shift-data.js';

export const untilCloseIssueKind = {
  no_close: 'no_close',
  not_following_close: 'not_following_close',
} as const;

export type UntilCloseIssue = (typeof untilCloseIssueKind)[keyof typeof untilCloseIssueKind];

type UntilCloseShift = Pick<Shift, 'untilClose' | 'startsAt' | 'endsAt'>;

export async function closesOf(
  db: DbClient,
  venue: Pick<Venue, 'id' | 'timeZone' | 'bankHolidayArea'>,
  departmentId: string,
): Promise<DepartmentClose> {
  return {
    timeZone: venue.timeZone,
    periods: await findOpeningPeriods(db, departmentId),
    specialDays: await findSpecialDayCloses(db, venue, departmentId),
    closeDownMinutes: await findCloseDownMinutes(db, { id: departmentId, venueId: venue.id }),
  };
}

export function closedDatesIn(weekStart: string, close: DepartmentClose): string[] {
  return weekDays(weekStart).filter((day) => closedDayOn(day, close) !== null);
}

export function specialDaysIn(weekStart: string, close: DepartmentClose) {
  return weekDays(weekStart).flatMap((date) => {
    const specialDay = specialDayIn(date, close);
    return specialDay ? [{ date, ...specialDay }] : [];
  });
}

export function weekClosesOf(weekStart: string, close: DepartmentClose) {
  return {
    closeDownMinutes: close.closeDownMinutes,
    days: weekDays(weekStart).map((date) => ({
      date,
      closedDay: closedDayOn(date, close),
      closesAt: closesOn(date, close),
    })),
  };
}

export function untilCloseEnd(startsAt: Date, close: DepartmentClose): Date | null {
  return untilCloseEndsAt(startsAt, close);
}

export function closeToFollow(startsAt: Date, close: DepartmentClose): Date | null {
  const endsAt = untilCloseEnd(startsAt, close);
  return endsAt && shiftTimesIssue(startsAt, endsAt) === null ? endsAt : null;
}

function endsAtClose(shift: UntilCloseShift, closeEnd: Date) {
  return closeEnd.getTime() === shift.endsAt.getTime();
}

export function untilCloseIssue(shift: UntilCloseShift, close: DepartmentClose, now: Date): UntilCloseIssue | null {
  if (!shift.untilClose || shift.startsAt <= now) {
    return null;
  }
  const endsAt = closeToFollow(shift.startsAt, close);
  if (!endsAt) {
    return untilCloseIssueKind.no_close;
  }
  return endsAtClose(shift, endsAt) ? null : untilCloseIssueKind.not_following_close;
}

async function overlapsAnotherShift(tx: Prisma.TransactionClient, shift: Shift, endsAt: Date) {
  const { staffMemberId, startsAt } = shift;
  return (await findOverlappingShift(tx, { staffMemberId, startsAt, endsAt }, shift.id)) !== null;
}

export async function afterHoursChange(tx: Prisma.TransactionClient, hoursOwner: HoursOwner, now: Date) {
  const venue = await findVenue(tx, hoursOwner.venueId);
  const upcoming = await findUntilCloseShiftsStartingAfter(tx, hoursOwner, now);
  const staffMemberIds = [...new Set(upcoming.map(({ staffMemberId }) => staffMemberId))];
  await lockActiveStaffMembersUntilCommit(tx, hoursOwner.venueId, staffMemberIds);
  const closes = new Map<string, DepartmentClose>();
  for (const shift of upcoming) {
    const close = closes.get(shift.departmentId) ?? (await closesOf(tx, venue, shift.departmentId));
    closes.set(shift.departmentId, close);
    const endsAt = closeToFollow(shift.startsAt, close);
    if (!endsAt || endsAtClose(shift, endsAt) || (await overlapsAnotherShift(tx, shift, endsAt))) {
      continue;
    }
    await moveShiftEnd(tx, shift.id, endsAt);
  }
}
