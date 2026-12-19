import { DraftOutcome, RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { shiftNeedColumns, shiftNeedOf, ofActiveRoleIn } from '#src/modules/shift-needs/shift-need-data.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';
import type { TokensUsed } from '#src/lib/answer-model.js';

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
    select: { id: true, name: true },
  });
}

export function findActiveRoleOfDepartment(db: DbClient, departmentId: string, nameKey: string) {
  return db.role.findFirst({ where: { departmentId, nameKey, archivedAt: null }, select: { id: true } });
}

export async function findShiftNeedsOfDepartment(db: DbClient, department: DepartmentKey) {
  const rows = await db.shiftNeed.findMany({
    where: ofActiveRoleIn(department),
    orderBy: [{ weekday: 'asc' }, { startsAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    select: shiftNeedColumns,
  });
  return rows.map(shiftNeedOf);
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

export function findLiveShiftsAround(
  db: DbClient,
  { departmentId, staffMemberIds, from, to }: { departmentId: string; staffMemberIds: string[]; from: Date; to: Date },
) {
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

export async function findRecentPublishedWeeksOfDepartment(
  db: DbClient,
  { departmentId, before, take }: { departmentId: string; before: string; take: number },
) {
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

export function startDraftRun(db: DbClient, data: Prisma.DraftRunUncheckedCreateInput) {
  return db.draftRun.create({ data, select: { id: true } });
}

export function finishDraftRun(
  db: DbClient,
  {
    id,
    tokensUsed: { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens },
    data,
  }: {
    id: string;
    tokensUsed: TokensUsed;
    data: { shiftsAdded: number; shiftsSkipped: number; outcome: DraftOutcome };
  },
) {
  return db.draftRun.update({
    where: { id },
    data: { ...data, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens },
  });
}

export function createDraftedShift(db: DbClient, data: Prisma.ShiftUncheckedCreateInput) {
  return db.shift.create({ data, include: withShiftRole });
}

export async function findStaffMemberForRules(db: DbClient, staffMemberId: string, roleId: string) {
  const staffMember = await db.staffMember.findUniqueOrThrow({
    where: { id: staffMemberId },
    select: { maximumMinutes: true, roles: { where: { roleId }, select: { roleId: true } } },
  });
  return { maximumMinutes: staffMember.maximumMinutes, canWorkRole: staffMember.roles.length > 0 };
}

export function findDraftRunInProgress(
  db: DbClient,
  { departmentId, weekStart, startedAfter }: { departmentId: string; weekStart: string; startedAfter: Date },
) {
  return db.draftRun.findFirst({
    where: { departmentId, weekStart: localDateColumn(weekStart), outcome: null, startedAt: { gt: startedAfter } },
    select: { id: true },
  });
}

export async function findInterruptedDraftRun(
  db: DbClient,
  { departmentId, weekStart, userId }: { departmentId: string; weekStart: string; userId: string },
) {
  const latest = await db.draftRun.findFirst({
    where: { departmentId, userId, weekStart: localDateColumn(weekStart) },
    orderBy: { startedAt: 'desc' },
    select: { id: true, outcome: true, retriedBy: { select: { id: true } } },
  });
  const interrupted = latest?.outcome === DraftOutcome.stopped || latest?.outcome === DraftOutcome.failed;
  return latest && interrupted && !latest.retriedBy ? { id: latest.id } : null;
}
