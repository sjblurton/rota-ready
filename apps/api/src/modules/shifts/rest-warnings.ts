import {
  addDays,
  dailyRestBreaches,
  otherShiftComes,
  restRule,
  zonedTimeToUtc,
  type DailyRestBreach,
} from '@rota-ready/shared';
import type { Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findLiveShiftsOfStaffBetween, type ShiftWithDepartment } from './shift-data.js';

const NEIGHBOURING_DAYS = 2;

export type DailyRestWarning<Worked> = {
  rule: typeof restRule.daily_rest;
  shiftId: string;
  restMinutes: number;
  otherShiftComes: keyof typeof otherShiftComes;
  otherShift: Worked;
};

type ShiftOnARota = Pick<Shift, 'id' | 'rotaId' | 'startsAt' | 'endsAt'>;

export function dailyRestWarningOn<Worked extends ShiftOnARota>(
  rotaId: string,
  { before, after, restMinutes }: DailyRestBreach<Worked>,
): DailyRestWarning<Worked>[] {
  const daily = { rule: restRule.daily_rest, restMinutes };
  if (after.rotaId === rotaId) {
    return [{ ...daily, shiftId: after.id, otherShiftComes: otherShiftComes.before, otherShift: before }];
  }
  if (before.rotaId === rotaId) {
    return [{ ...daily, shiftId: before.id, otherShiftComes: otherShiftComes.after, otherShift: after }];
  }
  return [];
}

type FindShiftsAroundWeekArguments = { weekStart: string; staffMemberIds: string[]; timeZone: string };

export function findShiftsAroundWeek(
  db: DbClient,
  { weekStart, staffMemberIds, timeZone }: FindShiftsAroundWeekArguments,
) {
  return findLiveShiftsOfStaffBetween(db, {
    staffMemberIds,
    from: zonedTimeToUtc({ localDate: addDays(weekStart, -NEIGHBOURING_DAYS), time: '00:00', timeZone }),
    to: zonedTimeToUtc({ localDate: addDays(weekStart, 7 + NEIGHBOURING_DAYS), time: '00:00', timeZone }),
  });
}

type UnsavedShift = ShiftOnARota & Pick<Shift, 'staffMemberId'>;

type FindShortRestBeforeSavingArguments = { unsaved: UnsavedShift; weekStart: string; timeZone: string };

export async function findShortRestBeforeSaving(
  db: DbClient,
  { unsaved, weekStart, timeZone }: FindShortRestBeforeSavingArguments,
) {
  const saved = await findShiftsAroundWeek(db, { weekStart, staffMemberIds: [unsaved.staffMemberId], timeZone });
  const shifts = [...saved.filter(({ id }) => id !== unsaved.id), unsaved];
  return dailyRestBreaches<ShiftWithDepartment | UnsavedShift>(shifts)
    .flatMap((breach) => dailyRestWarningOn(unsaved.rotaId, breach))
    .flatMap(({ shiftId, otherShift, ...shortRest }) =>
      shiftId === unsaved.id && 'department' in otherShift ? [{ ...shortRest, otherShift }] : [],
    );
}
