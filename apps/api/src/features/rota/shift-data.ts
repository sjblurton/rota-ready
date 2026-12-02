import type { Prisma, Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { weekStartDate } from './rota-data.js';

interface ShiftInWeekKey {
  id: string;
  venueId: string;
  weekStart: string;
}

export type ShiftTimes = Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt'>;

export type NotifiedShiftTimes = ShiftTimes & Pick<Shift, 'untilClose'>;

export const withShiftRole = { role: { select: { name: true } } } satisfies Prisma.ShiftInclude;

export type ShiftWithRole = Prisma.ShiftGetPayload<{ include: typeof withShiftRole }>;

function inWeek({ id, venueId, weekStart }: ShiftInWeekKey) {
  return { id, venueId, deletedAt: null, rota: { weekStart: weekStartDate(weekStart) } };
}

export function findShiftsOfRota(db: DbClient, rotaId: string) {
  return db.shift.findMany({
    where: { rotaId, deletedAt: null },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    include: withShiftRole,
  });
}

export function findNotifiedShiftsOfRota(db: DbClient, rotaId: string) {
  return db.shift.findMany({
    where: { rotaId, notifiedStaffMemberId: { not: null } },
    orderBy: [{ notifiedStartsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export function findLiveAndNotifiedShiftsOfRota(db: DbClient, rotaId: string) {
  return db.shift.findMany({
    where: { rotaId, OR: [{ deletedAt: null }, { notifiedStaffMemberId: { not: null } }] },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function moveNotifiedSnapshotForward(db: DbClient, shift: Shift) {
  const { notifiedStaffMemberId, notifiedStartsAt, notifiedEndsAt, notifiedUntilClose } = shift;
  const removedFromNotifiedStaffMember =
    shift.deletedAt !== null || notifiedStaffMemberId !== shift.staffMemberId;
  if (
    notifiedStaffMemberId &&
    notifiedStartsAt &&
    notifiedEndsAt &&
    removedFromNotifiedStaffMember
  ) {
    const removal = { startsAt: notifiedStartsAt, endsAt: notifiedEndsAt, untilClose: notifiedUntilClose };
    await db.shiftRemoval.upsert({
      where: { shiftId_staffMemberId: { shiftId: shift.id, staffMemberId: notifiedStaffMemberId } },
      create: { shiftId: shift.id, staffMemberId: notifiedStaffMemberId, ...removal },
      update: removal,
    });
  }
  const notified =
    shift.deletedAt === null
      ? {
          notifiedStaffMemberId: shift.staffMemberId,
          notifiedStartsAt: shift.startsAt,
          notifiedEndsAt: shift.endsAt,
          notifiedUntilClose: shift.untilClose,
        }
      : {
          notifiedStaffMemberId: null,
          notifiedStartsAt: null,
          notifiedEndsAt: null,
          notifiedUntilClose: false,
        };
  await db.shift.update({
    where: { id: shift.id },
    data: {
      previousStaffMemberId: notifiedStaffMemberId,
      previousStartsAt: notifiedStartsAt,
      previousEndsAt: notifiedEndsAt,
      previousUntilClose: notifiedUntilClose,
      ...notified,
    },
  });
}

export function findLiveShiftsOfActiveStaffInWeek(db: DbClient, venueId: string, weekStart: string) {
  return db.shift.findMany({
    where: {
      venueId,
      deletedAt: null,
      rota: { weekStart: weekStartDate(weekStart) },
      staffMember: { archivedAt: null },
    },
    include: { role: { select: { archivedAt: true } }, staffMember: { select: { usualRoleId: true } } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export type ShiftToCopy = Awaited<ReturnType<typeof findLiveShiftsOfActiveStaffInWeek>>[number];

export function findLiveShiftsOfStaffBetween(
  db: DbClient,
  staffMemberIds: string[],
  from: Date,
  to: Date,
) {
  return db.shift.findMany({
    where: { staffMemberId: { in: staffMemberIds }, deletedAt: null, startsAt: { lt: to }, endsAt: { gt: from } },
  });
}

export function findUntilCloseShiftsStartingAfter(db: DbClient, venueId: string, after: Date) {
  return db.shift.findMany({
    where: { venueId, untilClose: true, deletedAt: null, startsAt: { gt: after } },
  });
}

export function moveShiftEnd(db: DbClient, id: string, endsAt: Date) {
  return db.shift.update({ where: { id }, data: { endsAt } });
}

async function departmentsOfRoles(db: DbClient, roleIds: string[]) {
  const roles = await db.role.findMany({ where: { id: { in: roleIds } }, select: { id: true, departmentId: true } });
  return new Map(roles.map(({ id, departmentId }) => [id, departmentId]));
}

function inItsRolesDepartment<Shift extends { roleId: string }>(departments: Map<string, string>, shift: Shift) {
  const departmentId = departments.get(shift.roleId);
  if (!departmentId) throw new Error(`Role ${shift.roleId} not found`);
  return { ...shift, departmentId };
}

type ShiftWithoutDepartment<Input> = Omit<Input, 'departmentId'>;

export async function createShifts(db: DbClient, data: ShiftWithoutDepartment<Prisma.ShiftCreateManyInput>[]) {
  const departments = await departmentsOfRoles(db, data.map(({ roleId }) => roleId));
  return db.shift.createMany({ data: data.map((shift) => inItsRolesDepartment(departments, shift)) });
}

export async function hasLiveShifts(db: DbClient, rotaId: string) {
  return (await db.shift.count({ where: { rotaId, deletedAt: null } })) > 0;
}

export function findShiftInWeek(db: DbClient, key: ShiftInWeekKey) {
  return db.shift.findFirst({ where: inWeek(key), include: { rota: { select: { status: true } } } });
}

export async function hasOverlappingShift(
  db: DbClient,
  { staffMemberId, startsAt, endsAt }: ShiftTimes,
  exceptShiftId?: string,
) {
  const overlapping = await db.shift.findFirst({
    where: {
      staffMemberId,
      deletedAt: null,
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(exceptShiftId && { id: { not: exceptShiftId } }),
    },
  });
  return overlapping !== null;
}

export async function createShift(db: DbClient, data: ShiftWithoutDepartment<Prisma.ShiftUncheckedCreateInput>) {
  const departments = await departmentsOfRoles(db, [data.roleId]);
  return db.shift.create({ data: inItsRolesDepartment(departments, data), include: withShiftRole });
}

export function updateLiveShift(
  db: DbClient,
  id: string,
  data: Prisma.ShiftUncheckedUpdateInput,
) {
  return db.shift.update({ where: { id, deletedAt: null }, data, include: withShiftRole });
}

export function hardDeleteShift(db: DbClient, id: string) {
  return db.shift.delete({ where: { id } });
}

export function softDeleteShift(db: DbClient, id: string, deletedAt: Date) {
  return db.shift.update({ where: { id }, data: { deletedAt } });
}
