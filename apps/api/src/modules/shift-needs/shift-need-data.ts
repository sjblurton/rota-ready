import {
  weekdaySchema,
  type DayShiftNeed,
  type ShiftNeed,
  type ShiftNeedRequest,
  type Weekday,
} from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { timeOfDay, wallClockTime } from '#src/modules/opening-hours/opening-hours-data.js';

export interface ShiftNeedKey {
  id: string;
  department: DepartmentKey;
}

export const shiftNeedColumns = {
  id: true,
  weekday: true,
  roleId: true,
  startsAt: true,
  endsAt: true,
  headcount: true,
} as const;

interface ShiftNeedRow {
  id: string;
  weekday: number;
  roleId: string;
  startsAt: Date | null;
  endsAt: Date | null;
  headcount: number;
}

export function shiftNeedOf({ id, weekday, roleId, startsAt, endsAt, headcount }: ShiftNeedRow): ShiftNeed {
  return {
    id,
    weekday: weekdaySchema.parse(weekday),
    roleId,
    startTime: startsAt && wallClockTime(startsAt),
    endTime: endsAt && wallClockTime(endsAt),
    headcount,
  };
}

export function columnsOf({ weekday, roleId, startTime, endTime, headcount }: ShiftNeedRequest) {
  return {
    weekday,
    roleId,
    startsAt: startTime === null ? null : timeOfDay(startTime),
    endsAt: endTime === null ? null : timeOfDay(endTime),
    headcount,
  };
}

export function ofActiveRoleIn({ id, venueId }: DepartmentKey) {
  return { venueId, role: { departmentId: id, archivedAt: null } };
}

type ReplaceShiftNeedsOnArguments = { department: DepartmentKey; weekdays: Weekday[]; shiftNeeds: DayShiftNeed[] };

export async function replaceShiftNeedsOn(
  db: DbClient,
  { department, weekdays, shiftNeeds }: ReplaceShiftNeedsOnArguments,
) {
  await db.shiftNeed.deleteMany({ where: { weekday: { in: weekdays }, ...ofActiveRoleIn(department) } });
  await db.shiftNeed.createMany({
    data: weekdays.flatMap((weekday) =>
      shiftNeeds.map((shiftNeed) => ({ venueId: department.venueId, ...columnsOf({ weekday, ...shiftNeed }) })),
    ),
  });
}

type MoveShiftNeedsArguments = { venueId: string; fromRoleId: string; intoRoleId: string };

export async function moveShiftNeeds(db: DbClient, { venueId, fromRoleId, intoRoleId }: MoveShiftNeedsArguments) {
  await db.shiftNeed.updateMany({ where: { venueId, roleId: fromRoleId }, data: { roleId: intoRoleId } });
}

export async function shiftNeedExists(db: DbClient, { id, department }: ShiftNeedKey) {
  return (await db.shiftNeed.count({ where: { id, ...ofActiveRoleIn(department) } })) > 0;
}
