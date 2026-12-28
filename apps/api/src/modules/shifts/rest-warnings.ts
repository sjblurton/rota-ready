import { addDays, dailyRestBreaches, otherShiftComes, zonedTimeToUtc } from '@rota-ready/shared';
import type { Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findLiveShiftsOfStaffBetween, type ShiftWithDepartment } from './shift-data.js';

const NEIGHBOURING_DAYS = 2;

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

type UnsavedShift = Pick<Shift, 'id' | 'staffMemberId' | 'startsAt' | 'endsAt'>;

type ShortRestBeforeSaving = {
  restMinutes: number;
  otherShiftComes: keyof typeof otherShiftComes;
  otherShift: ShiftWithDepartment;
};

type FindShortRestBeforeSavingArguments = { unsaved: UnsavedShift; weekStart: string; timeZone: string };

export async function findShortRestBeforeSaving(
  db: DbClient,
  { unsaved, weekStart, timeZone }: FindShortRestBeforeSavingArguments,
) {
  const saved = await findShiftsAroundWeek(db, { weekStart, staffMemberIds: [unsaved.staffMemberId], timeZone });
  const shifts = [...saved.filter(({ id }) => id !== unsaved.id), unsaved];
  return dailyRestBreaches<ShiftWithDepartment | UnsavedShift>(shifts).flatMap(
    ({ before, after, restMinutes }): ShortRestBeforeSaving[] => {
      if (after.id === unsaved.id && 'department' in before) {
        return [{ restMinutes, otherShiftComes: otherShiftComes.before, otherShift: before }];
      }
      if (before.id === unsaved.id && 'department' in after) {
        return [{ restMinutes, otherShiftComes: otherShiftComes.after, otherShift: after }];
      }
      return [];
    },
  );
}
