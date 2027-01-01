import { DraftOutcome, RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { shiftNeedColumns, shiftNeedOf, ofActiveRoleIn } from '#src/modules/shift-needs/shift-need-data.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';
import type { TokensUsed } from '#src/lib/answer-model.js';

type FindStaffWorkingDepartmentArguments = { venueId: string; departmentId: string };

export function findStaffWorkingDepartment(
  db: DbClient,
  { venueId, departmentId }: FindStaffWorkingDepartmentArguments,
) {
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

type FindActiveRoleOfDepartmentArguments = { departmentId: string; nameKey: string };

export function findActiveRoleOfDepartment(
  db: DbClient,
  { departmentId, nameKey }: FindActiveRoleOfDepartmentArguments,
) {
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

type FindLiveShiftsAroundArguments = { departmentId: string; staffMemberIds: string[]; from: Date; to: Date };

export function findLiveShiftsAround(
  db: DbClient,
  { departmentId, staffMemberIds, from, to }: FindLiveShiftsAroundArguments,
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

type FindRecentPublishedWeeksOfDepartmentArguments = { departmentId: string; before: string; take: number };

export async function findRecentPublishedWeeksOfDepartment(
  db: DbClient,
  { departmentId, before, take }: FindRecentPublishedWeeksOfDepartmentArguments,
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

type FindShiftsOfDepartmentWeekArguments = { departmentId: string; weekStart: string };

export function findShiftsOfDepartmentWeek(
  db: DbClient,
  { departmentId, weekStart }: FindShiftsOfDepartmentWeekArguments,
) {
  return db.shift.findMany({
    where: { departmentId, deletedAt: null, rota: { weekStart: localDateColumn(weekStart) } },
    orderBy: inStartOrder,
    select: { id: true, roleId: true, startsAt: true, endsAt: true, untilClose: true },
  });
}

export function startDraftRun(db: DbClient, data: Prisma.DraftRunUncheckedCreateInput) {
  return db.draftRun.create({ data, select: { id: true } });
}

type FinishDraftRunArguments = {
  id: string;
  tokensUsed: TokensUsed;
  data: { shiftsAdded: number; shiftsSkipped: number; outcome: DraftOutcome };
};

export function finishDraftRun(
  db: DbClient,
  { id, tokensUsed: { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }, data }: FinishDraftRunArguments,
) {
  return db.draftRun.update({
    where: { id },
    data: { ...data, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens },
  });
}

export function createDraftedShift(db: DbClient, data: Prisma.ShiftUncheckedCreateInput) {
  return db.shift.create({ data, include: withShiftRole });
}

type FindStaffMemberForRulesArguments = { staffMemberId: string; roleId: string };

export async function findStaffMemberForRules(
  db: DbClient,
  { staffMemberId, roleId }: FindStaffMemberForRulesArguments,
) {
  const staffMember = await db.staffMember.findUniqueOrThrow({
    where: { id: staffMemberId },
    select: { maximumMinutes: true, roles: { where: { roleId }, select: { roleId: true } } },
  });
  return { maximumMinutes: staffMember.maximumMinutes, canWorkRole: staffMember.roles.length > 0 };
}

type FindDraftRunInProgressArguments = { departmentId: string; weekStart: string; startedAfter: Date };

export function findDraftRunInProgress(
  db: DbClient,
  { departmentId, weekStart, startedAfter }: FindDraftRunInProgressArguments,
) {
  return db.draftRun.findFirst({
    where: { departmentId, weekStart: localDateColumn(weekStart), outcome: null, startedAt: { gt: startedAfter } },
    select: { id: true },
  });
}

type FindInterruptedDraftRunArguments = { departmentId: string; weekStart: string; userId: string };

export async function findInterruptedDraftRun(
  db: DbClient,
  { departmentId, weekStart, userId }: FindInterruptedDraftRunArguments,
) {
  const latest = await db.draftRun.findFirst({
    where: { departmentId, userId, weekStart: localDateColumn(weekStart) },
    orderBy: { startedAt: 'desc' },
    select: { id: true, outcome: true, retriedBy: { select: { id: true } } },
  });
  const wasInterrupted = latest?.outcome === DraftOutcome.stopped || latest?.outcome === DraftOutcome.failed;
  return latest && wasInterrupted && !latest.retriedBy ? { id: latest.id } : null;
}

type FindDepartmentsOfStaffArguments = { venueId: string; staffMemberIds: string[] };

export async function findDepartmentsOfStaff(
  db: DbClient,
  { venueId, staffMemberIds }: FindDepartmentsOfStaffArguments,
) {
  const staff = await db.staffMember.findMany({
    where: { venueId, id: { in: staffMemberIds } },
    select: {
      id: true,
      roles: { where: { role: { archivedAt: null } }, select: { role: { select: { departmentId: true } } } },
    },
  });
  return new Map(staff.map(({ id, roles }) => [id, new Set(roles.map(({ role }) => role.departmentId))]));
}

type FindFirstShiftsOfStaffArguments = { venueId: string; staffMemberIds: string[] };

export function findFirstShiftsOfStaff(db: DbClient, { venueId, staffMemberIds }: FindFirstShiftsOfStaffArguments) {
  return db.shift.findMany({
    where: { venueId, staffMemberId: { in: staffMemberIds }, deletedAt: null },
    orderBy: { startsAt: 'asc' },
    distinct: ['staffMemberId'],
    select: { staffMemberId: true, startsAt: true },
  });
}

type FindRotasOfVenueBetweenArguments = { venueId: string; from: string; to: string };

export async function findRotasOfVenueBetween(db: DbClient, { venueId, from, to }: FindRotasOfVenueBetweenArguments) {
  const rotas = await db.rota.findMany({
    where: { venueId, weekStart: { gte: localDateColumn(from), lte: localDateColumn(to) } },
    select: {
      departmentId: true,
      weekStart: true,
      status: true,
      shifts: { where: { deletedAt: null }, take: 1, select: { id: true } },
    },
  });
  return rotas.map(({ departmentId, weekStart, status, shifts }) => ({
    departmentId,
    weekStart: localDateOfColumn(weekStart),
    status,
    hasShifts: shifts.length > 0,
  }));
}
