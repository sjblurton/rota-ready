import type { DraftOutcome, Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export function findStaffWorkingDepartment(db: DbClient, venueId: string, departmentId: string) {
  const departmentRole = { departmentId, archivedAt: null };
  return db.staffMember.findMany({
    where: { venueId, archivedAt: null, roles: { some: { role: departmentRole } } },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      roles: { where: { role: departmentRole }, select: { role: { select: { name: true } } } },
    },
  });
}


export function findActiveRolesOfDepartment(db: DbClient, departmentId: string) {
  return db.role.findMany({
    where: { departmentId, archivedAt: null },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, nameKey: true },
  });
}

export function findActiveRoleOfDepartment(db: DbClient, departmentId: string, nameKey: string) {
  return db.role.findFirst({ where: { departmentId, nameKey, archivedAt: null }, select: { id: true } });
}

export function findLiveShiftsOfStaffInWeek(db: DbClient, staffMemberIds: string[], from: Date, to: Date) {
  return db.shift.findMany({
    where: { staffMemberId: { in: staffMemberIds }, deletedAt: null, startsAt: { lt: to }, endsAt: { gt: from } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    select: {
      staffMemberId: true,
      departmentId: true,
      startsAt: true,
      endsAt: true,
      role: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
}

export type ShiftOfStaffInWeek = Awaited<ReturnType<typeof findLiveShiftsOfStaffInWeek>>[number];

export function startDraftRun(db: DbClient, data: Prisma.DraftRunUncheckedCreateInput) {
  return db.draftRun.create({ data, select: { id: true } });
}

export function finishDraftRun(
  db: DbClient,
  id: string,
  data: { shiftsAdded: number; shiftsSkipped: number; outcome: DraftOutcome },
) {
  return db.draftRun.update({ where: { id }, data });
}
