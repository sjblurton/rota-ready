import { RotaStatus, type DraftOutcome, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';

export function findStaffWorkingDepartment(db: DbClient, venueId: string, departmentId: string) {
  const departmentRole = { departmentId, archivedAt: null };
  return db.staffMember.findMany({
    where: { venueId, archivedAt: null, roles: { some: { role: departmentRole } } },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      targetMinutes: true,
      maximumMinutes: true,
      note: true,
      usualRole: { select: { name: true } },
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

const shiftToDraftAroundColumns = {
  staffMemberId: true,
  departmentId: true,
  startsAt: true,
  endsAt: true,
  untilClose: true,
  role: { select: { name: true } },
  department: { select: { name: true } },
  staffMember: { select: { name: true, archivedAt: true } },
} as const;

const inStartOrder = [{ startsAt: 'asc' }, { createdAt: 'asc' }] satisfies Prisma.ShiftOrderByWithRelationInput[];

export function findLiveShiftsAround(db: DbClient, departmentId: string, staffMemberIds: string[], from: Date, to: Date) {
  return db.shift.findMany({
    where: {
      deletedAt: null,
      startsAt: { lt: to },
      endsAt: { gt: from },
      OR: [{ staffMemberId: { in: staffMemberIds } }, { departmentId }],
    },
    orderBy: inStartOrder,
    select: shiftToDraftAroundColumns,
  });
}

export async function findRecentPublishedWeeksOfDepartment(db: DbClient, departmentId: string, before: string, take: number) {
  const rotas = await db.rota.findMany({
    where: {
      departmentId,
      status: RotaStatus.published,
      weekStart: { lt: localDateColumn(before) },
      shifts: { some: { deletedAt: null } },
    },
    orderBy: { weekStart: 'desc' },
    take,
    select: {
      weekStart: true,
      shifts: { where: { deletedAt: null }, orderBy: inStartOrder, select: shiftToDraftAroundColumns },
    },
  });
  return rotas.map(({ weekStart, shifts }) => ({ weekStart: localDateOfColumn(weekStart), shifts }));
}

export async function findPublishedWeeksOfDepartment(db: DbClient, departmentId: string, weekStarts: string[]) {
  const rotas = await db.rota.findMany({
    where: { departmentId, status: RotaStatus.published, weekStart: { in: weekStarts.map(localDateColumn) } },
    orderBy: { weekStart: 'asc' },
    select: {
      weekStart: true,
      shifts: { where: { deletedAt: null }, orderBy: inStartOrder, select: shiftToDraftAroundColumns },
    },
  });
  return rotas.map(({ weekStart, shifts }) => ({ weekStart: localDateOfColumn(weekStart), shifts }));
}

export async function findPublishedWeekHoursOfDepartment(db: DbClient, departmentId: string, from: string, before: string) {
  const rotas = await db.rota.findMany({
    where: {
      departmentId,
      status: RotaStatus.published,
      weekStart: { gte: localDateColumn(from), lt: localDateColumn(before) },
    },
    orderBy: { weekStart: 'asc' },
    select: { weekStart: true, shifts: { where: { deletedAt: null }, select: { startsAt: true, endsAt: true } } },
  });
  return rotas.map(({ weekStart, shifts }) => ({ weekStart: localDateOfColumn(weekStart), shifts }));
}

export function findPublishedShiftsOfDepartmentStartingBetween(db: DbClient, departmentId: string, from: Date, to: Date) {
  return db.shift.findMany({
    where: {
      departmentId,
      deletedAt: null,
      rota: { status: RotaStatus.published },
      startsAt: { gte: from, lt: to },
    },
    orderBy: inStartOrder,
    select: shiftToDraftAroundColumns,
  });
}

export function findLiveShiftsOfDepartmentStartingBetween(db: DbClient, departmentId: string, from: Date, to: Date) {
  return db.shift.findMany({
    where: { departmentId, deletedAt: null, startsAt: { gte: from, lt: to } },
    orderBy: inStartOrder,
    select: { id: true, roleId: true, startsAt: true, endsAt: true, untilClose: true },
  });
}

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

export function findStaffMemberHoursOfWeek(db: DbClient, staffMemberId: string, weekStartsAt: Date, nextWeekStartsAt: Date) {
  return db.staffMember.findUniqueOrThrow({
    where: { id: staffMemberId },
    select: {
      maximumMinutes: true,
      shifts: {
        where: { deletedAt: null, startsAt: { gte: weekStartsAt, lt: nextWeekStartsAt } },
        select: { startsAt: true, endsAt: true },
      },
    },
  });
}

export function findDraftedShiftsOfWeek(db: DbClient, departmentId: string, weekStart: Date) {
  return db.shift.findMany({
    where: { deletedAt: null, draftRunId: { not: null }, rota: { departmentId, weekStart } },
    orderBy: inStartOrder,
    include: {
      role: { select: { name: true } },
      department: { select: { name: true } },
      staffMember: { select: { name: true, archivedAt: true } },
    },
  });
}

export function findDraftInstructionsOfWeek(db: DbClient, departmentId: string, weekStart: Date) {
  return db.draftInstruction.findMany({
    where: { departmentId, weekStart },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, text: true },
  });
}

export function addDraftInstruction(db: DbClient, data: Prisma.DraftInstructionUncheckedCreateInput) {
  return db.draftInstruction.create({ data, select: { id: true } });
}

export async function removeDraftInstruction(db: DbClient, departmentId: string, weekStart: Date, id: string) {
  const { count } = await db.draftInstruction.deleteMany({ where: { id, departmentId, weekStart } });
  return count > 0;
}

export function removeDraftInstructionsOfWeek(db: DbClient, departmentId: string, weekStart: Date) {
  return db.draftInstruction.deleteMany({ where: { departmentId, weekStart } });
}
