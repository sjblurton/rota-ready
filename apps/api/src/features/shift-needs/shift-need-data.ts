import { weekdaySchema, type DayShiftNeed, type ShiftNeed, type ShiftNeedRequest, type Weekday } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { timeOfDay, wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

export interface ShiftNeedKey {
  id: string;
  department: DepartmentKey;
}

const shiftNeedColumns = {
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

function shiftNeedOf({ id, weekday, roleId, startsAt, endsAt, headcount }: ShiftNeedRow): ShiftNeed {
  return {
    id,
    weekday: weekdaySchema.parse(weekday),
    roleId,
    startTime: startsAt && wallClockTime(startsAt),
    endTime: endsAt && wallClockTime(endsAt),
    headcount,
  };
}

function columnsOf({ weekday, roleId, startTime, endTime, headcount }: ShiftNeedRequest) {
  return {
    weekday,
    roleId,
    startsAt: startTime === null ? null : timeOfDay(startTime),
    endsAt: endTime === null ? null : timeOfDay(endTime),
    headcount,
  };
}

function ofActiveRoleIn({ id, venueId }: DepartmentKey) {
  return { venueId, role: { departmentId: id, archivedAt: null } };
}

export async function findShiftNeedsOfDepartment(db: DbClient, department: DepartmentKey): Promise<ShiftNeed[]> {
  const rows = await db.shiftNeed.findMany({
    where: ofActiveRoleIn(department),
    orderBy: [{ weekday: 'asc' }, { startsAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    select: shiftNeedColumns,
  });
  return rows.map(shiftNeedOf);
}

export async function createShiftNeed(
  db: DbClient,
  department: DepartmentKey,
  request: ShiftNeedRequest,
): Promise<ShiftNeed> {
  return shiftNeedOf(
    await db.shiftNeed.create({
      data: { venueId: department.venueId, ...columnsOf(request) },
      select: shiftNeedColumns,
    }),
  );
}

export async function updateShiftNeed(
  db: DbClient,
  { id, department }: ShiftNeedKey,
  request: ShiftNeedRequest,
): Promise<ShiftNeed | null> {
  const { count } = await db.shiftNeed.updateMany({
    where: { id, ...ofActiveRoleIn(department) },
    data: columnsOf(request),
  });
  if (count === 0) return null;
  return shiftNeedOf(await db.shiftNeed.findUniqueOrThrow({ where: { id }, select: shiftNeedColumns }));
}

export async function deleteShiftNeed(db: DbClient, { id, department }: ShiftNeedKey): Promise<boolean> {
  const { count } = await db.shiftNeed.deleteMany({ where: { id, ...ofActiveRoleIn(department) } });
  return count === 1;
}

export async function replaceShiftNeedsOn(
  db: DbClient,
  department: DepartmentKey,
  weekdays: Weekday[],
  shiftNeeds: DayShiftNeed[],
) {
  await db.shiftNeed.deleteMany({ where: { weekday: { in: weekdays }, ...ofActiveRoleIn(department) } });
  await db.shiftNeed.createMany({
    data: weekdays.flatMap((weekday) =>
      shiftNeeds.map((shiftNeed) => ({ venueId: department.venueId, ...columnsOf({ weekday, ...shiftNeed }) })),
    ),
  });
}

export async function moveShiftNeeds(db: DbClient, venueId: string, fromRoleId: string, intoRoleId: string) {
  await db.shiftNeed.updateMany({ where: { venueId, roleId: fromRoleId }, data: { roleId: intoRoleId } });
}
