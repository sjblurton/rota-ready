import type { Prisma, Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { weekStartDate } from './rota-data.js';

interface ShiftInWeekKey {
  id: string;
  departmentId: string;
  weekStart: string;
}

export type ShiftTimes = Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt'>;

export type NotifiedShiftTimes = ShiftTimes & Pick<Shift, 'untilClose'>;

export const withShiftRole = { role: { select: { name: true } } } satisfies Prisma.ShiftInclude;

export type ShiftWithRole = Prisma.ShiftGetPayload<{ include: typeof withShiftRole }>;

function inWeek({ id, departmentId, weekStart }: ShiftInWeekKey) {
  return { id, deletedAt: null, rota: { departmentId, weekStart: weekStartDate(weekStart) } };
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

export function findLiveShiftsOfActiveStaffInWeek(db: DbClient, departmentId: string, weekStart: string) {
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

export function findLiveShiftsOfStaffBetween(
  db: DbClient,
  staffMemberIds: string[],
  from: Date,
  to: Date,
) {
  return db.shift.findMany({
    where: { staffMemberId: { in: staffMemberIds }, deletedAt: null, startsAt: { lt: to }, endsAt: { gt: from } },
    include: { department: { select: { name: true } } },
  });
}

export type ShiftWithDepartment = Awaited<ReturnType<typeof findLiveShiftsOfStaffBetween>>[number];

export function findLiveShiftsOfStaffInWeek(db: DbClient, staffMemberIds: string[], weekStart: string) {
  return db.shift.findMany({
    where: { staffMemberId: { in: staffMemberIds }, deletedAt: null, rota: { weekStart: weekStartDate(weekStart) } },
    include: { department: { select: { name: true } } },
  });
}

export type HoursOwner = { venueId: string } | { venueId: string; departmentId: string };

export function findUntilCloseShiftsStartingAfter(db: DbClient, hoursOwner: HoursOwner, after: Date) {
  return db.shift.findMany({
    where: { ...hoursOwner, untilClose: true, deletedAt: null, startsAt: { gt: after } },
  });
}

export function moveShiftEnd(db: DbClient, id: string, endsAt: Date) {
  return db.shift.update({ where: { id }, data: { endsAt } });
}

export function createShifts(db: DbClient, data: Prisma.ShiftCreateManyInput[]) {
  return db.shift.createMany({ data });
}

export function findLiveShiftsOfStaffMemberOnRota(db: DbClient, rotaId: string, staffMemberId: string) {
  return db.shift.findMany({ where: { rotaId, staffMemberId, deletedAt: null } });
}

export async function hasLiveShifts(db: DbClient, rotaId: string) {
  return (await db.shift.count({ where: { rotaId, deletedAt: null } })) > 0;
}

export function findShiftInWeek(db: DbClient, key: ShiftInWeekKey) {
  return db.shift.findFirst({ where: inWeek(key), include: { rota: { select: { status: true } } } });
}

export function findOverlappingShift(
  db: DbClient,
  { staffMemberId, startsAt, endsAt }: ShiftTimes,
  exceptShiftId?: string,
) {
  return db.shift.findFirst({
    where: {
      staffMemberId,
      deletedAt: null,
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(exceptShiftId && { id: { not: exceptShiftId } }),
    },
    orderBy: { startsAt: 'asc' },
    include: { department: { select: { name: true } } },
  });
}

export type OverlappingShift = NonNullable<Awaited<ReturnType<typeof findOverlappingShift>>>;

export function createShift(db: DbClient, data: Prisma.ShiftUncheckedCreateInput) {
  return db.shift.create({ data, include: withShiftRole });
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
