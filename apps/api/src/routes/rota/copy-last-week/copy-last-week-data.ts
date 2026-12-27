import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import {
  findRotaOfWeek,
  findRowsOfRota,
  startingStaffOf,
  weekStartDate,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';

export async function findRowsOfWeek(db: DbClient, department: RotaDepartment, weekStart: string) {
  const saved = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
  return saved ? findRowsOfRota(db, saved.id) : startingStaffOf(db, department, weekStart);
}

type FindLiveShiftsOfActiveStaffInWeekArguments = { departmentId: string; weekStart: string };

export function findLiveShiftsOfActiveStaffInWeek(
  db: DbClient,
  { departmentId, weekStart }: FindLiveShiftsOfActiveStaffInWeekArguments,
) {
  return db.shift.findMany({
    where: {
      departmentId,
      deletedAt: null,
      rota: { weekStart: weekStartDate(weekStart) },
      staffMember: { archivedAt: null },
    },
    include: {
      role: { select: { id: true, archivedAt: true, departmentId: true } },
      staffMember: { select: { usualRole: { select: { id: true, departmentId: true } } } },
    },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export type ShiftToCopy = Awaited<ReturnType<typeof findLiveShiftsOfActiveStaffInWeek>>[number];

export async function findStaffMemberIdsOfDepartment(db: DbClient, departmentId: string) {
  const roles = await db.staffMemberRole.findMany({
    where: { role: { departmentId, archivedAt: null } },
    select: { staffMemberId: true },
  });
  return roles.map(({ staffMemberId }) => staffMemberId);
}

export function createShifts(db: DbClient, data: Prisma.ShiftCreateManyInput[]) {
  return db.shift.createMany({ data });
}
