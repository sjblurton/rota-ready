import { RotaStatus, type Prisma, type Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { weekStartDate } from '#src/modules/rotas/rota-data.js';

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

export function findLiveShiftsOfStaffBetween(db: DbClient, staffMemberIds: string[], from: Date, to: Date) {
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
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export function moveShiftEnd(db: DbClient, id: string, endsAt: Date) {
  return db.shift.update({ where: { id }, data: { endsAt } });
}

export function findLiveShiftsOfStaffMemberOnRota(db: DbClient, rotaId: string, staffMemberId: string) {
  return db.shift.findMany({ where: { rotaId, staffMemberId, deletedAt: null } });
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

export function publishedShiftOf(staffMemberId: string, shiftId: string) {
  return { id: shiftId, staffMemberId, deletedAt: null, rota: { status: RotaStatus.published } };
}

export async function publishedShiftExists(db: DbClient, staffMemberId: string, shiftId: string) {
  return (await db.shift.count({ where: publishedShiftOf(staffMemberId, shiftId) })) > 0;
}
