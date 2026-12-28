import { DepartmentAccessLevel } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import { unavailableDateColumns, unavailableDateOf } from '#src/modules/unavailable-dates/unavailable-date-data.js';
import {
  unavailableEveryWeekColumns,
  unavailableEveryWeekOf,
} from '#src/modules/unavailable-every-week/unavailable-every-week-data.js';

type CanEditDepartmentArguments = { userId: string; departmentId: string };

export async function canEditDepartment(db: DbClient, { userId, departmentId }: CanEditDepartmentArguments) {
  const found = await db.departmentAccess.count({ where: { userId, departmentId, level: DepartmentAccessLevel.edit } });
  return found > 0;
}

export async function findFirstWeekOnRecord(db: DbClient, departmentId: string) {
  const first = await db.rota.findFirst({
    where: { departmentId, OR: [{ rows: { some: {} } }, { shifts: { some: { deletedAt: null } } }] },
    orderBy: { weekStart: 'asc' },
    select: { weekStart: true },
  });
  return first && localDateOfColumn(first.weekStart);
}

type DateRange = { from: string; to: string };

const weekStartIn = ({ from, to }: DateRange) => ({ gte: localDateColumn(from), lte: localDateColumn(to) });

type FindRotasOfDepartmentArguments = { departmentId: string; weeks: DateRange };

export async function findRotasOfDepartment(db: DbClient, { departmentId, weeks }: FindRotasOfDepartmentArguments) {
  const rotas = await db.rota.findMany({
    where: { departmentId, weekStart: weekStartIn(weeks) },
    select: { weekStart: true, status: true, rows: { select: { staffMemberId: true } } },
  });
  return rotas.map(({ weekStart, status, rows }) => ({
    weekStart: localDateOfColumn(weekStart),
    status,
    staffMemberIds: rows.map(({ staffMemberId }) => staffMemberId),
  }));
}

type FindComparedStaffArguments = { venueId: string; ids: string[]; dates: DateRange };

export async function findComparedStaff(db: DbClient, { venueId, ids, dates }: FindComparedStaffArguments) {
  const staff = await db.staffMember.findMany({
    where: { venueId, id: { in: ids }, archivedAt: null },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      unavailableDates: {
        where: { lastDate: { gte: localDateColumn(dates.from) }, firstDate: { lte: localDateColumn(dates.to) } },
        select: unavailableDateColumns,
      },
      unavailableEveryWeek: { select: unavailableEveryWeekColumns },
    },
  });
  return staff.map(({ unavailableDates, unavailableEveryWeek, ...staffMember }) => ({
    ...staffMember,
    unavailable: {
      dates: unavailableDates.map(unavailableDateOf),
      everyWeek: unavailableEveryWeek.map(unavailableEveryWeekOf),
    },
  }));
}

type FindFirstWeeksOnRotaArguments = { venueId: string; staffMemberIds: string[] };

export async function findFirstWeeksOnRota(db: DbClient, { venueId, staffMemberIds }: FindFirstWeeksOnRotaArguments) {
  const rows = await db.rotaRow.findMany({
    where: { staffMemberId: { in: staffMemberIds }, rota: { venueId } },
    orderBy: { rota: { weekStart: 'asc' } },
    distinct: ['staffMemberId'],
    select: { staffMemberId: true, rota: { select: { weekStart: true } } },
  });
  return new Map(rows.map(({ staffMemberId, rota }) => [staffMemberId, localDateOfColumn(rota.weekStart)]));
}

type FindShiftsOfStaffInWeeksArguments = { venueId: string; staffMemberIds: string[]; weeks: DateRange };

export function findShiftsOfStaffInWeeks(
  db: DbClient,
  { venueId, staffMemberIds, weeks }: FindShiftsOfStaffInWeeksArguments,
) {
  return db.shift.findMany({
    where: {
      venueId,
      staffMemberId: { in: staffMemberIds },
      deletedAt: null,
      rota: { weekStart: weekStartIn(weeks) },
    },
    include: { rota: { select: { status: true } } },
  });
}

type FindRowsOfStaffInWeeksArguments = { venueId: string; staffMemberIds: string[]; weeks: DateRange };

export async function findRowsOfStaffInWeeks(
  db: DbClient,
  { venueId, staffMemberIds, weeks }: FindRowsOfStaffInWeeksArguments,
) {
  const rows = await db.rotaRow.findMany({
    where: { staffMemberId: { in: staffMemberIds }, rota: { venueId, weekStart: weekStartIn(weeks) } },
    select: { staffMemberId: true, rota: { select: { weekStart: true } } },
  });
  return rows.map(({ staffMemberId, rota }) => ({ staffMemberId, weekStart: localDateOfColumn(rota.weekStart) }));
}
