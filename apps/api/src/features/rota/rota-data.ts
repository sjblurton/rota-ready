import { addDays } from '@rota-ready/shared';
import { RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { unavailableDateColumns, unavailableDateOf } from '#src/features/unavailable-dates/unavailable-date-data.js';
import {
  unavailableEveryWeekColumns,
  unavailableEveryWeekOf,
} from '#src/features/unavailable-every-week/unavailable-every-week-data.js';

const DAYS_IN_WEEK = 7;

export function weekStartDate(weekStart: string): Date {
  return new Date(`${weekStart}T00:00:00Z`);
}

export interface RotaDepartment {
  id: string;
  venueId: string;
}

export async function findOrStartRota(db: DbClient, department: RotaDepartment, weekStart: string) {
  await db.$executeRaw`
    WITH created AS (
      INSERT INTO rotas (id, venue_id, department_id, week_start)
      VALUES (gen_random_uuid(), ${department.venueId}::uuid, ${department.id}::uuid, ${weekStart}::date)
      ON CONFLICT (department_id, week_start) DO NOTHING
      RETURNING id
    ),
    latest_earlier AS (
      SELECT id FROM rotas
      WHERE department_id = ${department.id}::uuid AND week_start < ${weekStart}::date
      ORDER BY week_start DESC
      LIMIT 1
    ),
    carried_over AS (
      SELECT rota_rows.staff_member_id
      FROM latest_earlier
      JOIN rota_rows ON rota_rows.rota_id = latest_earlier.id
    ),
    working_the_departments_roles AS (
      SELECT staff_member_roles.staff_member_id
      FROM staff_member_roles
      JOIN roles ON roles.id = staff_member_roles.role_id
      WHERE roles.department_id = ${department.id}::uuid AND NOT EXISTS (SELECT 1 FROM latest_earlier)
    )
    INSERT INTO rota_rows (rota_id, staff_member_id)
    SELECT created.id, starting.staff_member_id
    FROM created
    CROSS JOIN (SELECT * FROM carried_over UNION SELECT * FROM working_the_departments_roles) starting
    JOIN staff_members ON staff_members.id = starting.staff_member_id AND staff_members.archived_at IS NULL`;
  return db.rota.findUniqueOrThrow({
    where: { departmentId_weekStart: { departmentId: department.id, weekStart: weekStartDate(weekStart) } },
  });
}

async function staffMemberIdsOfRows(db: DbClient, where: Prisma.RotaRowWhereInput) {
  const rows = await db.rotaRow.findMany({
    where,
    orderBy: [{ createdAt: 'asc' }, { staffMemberId: 'asc' }],
    select: { staffMemberId: true },
  });
  return rows.map(({ staffMemberId }) => staffMemberId);
}

export function findRowsOfRota(db: DbClient, rotaId: string) {
  return staffMemberIdsOfRows(db, { rotaId });
}

export function findRowsOfWeek(db: DbClient, departmentId: string, weekStart: string) {
  return staffMemberIdsOfRows(db, { rota: { departmentId, weekStart: weekStartDate(weekStart) } });
}

export function addRotaRows(db: DbClient, rotaId: string, staffMemberIds: Iterable<string>) {
  return db.rotaRow.createMany({
    data: [...new Set(staffMemberIds)].map((staffMemberId) => ({ rotaId, staffMemberId })),
    skipDuplicates: true,
  });
}

export async function hasRotaRow(db: DbClient, rotaId: string, staffMemberId: string) {
  return (await db.rotaRow.count({ where: { rotaId, staffMemberId } })) === 1;
}

export function deleteRotaRow(db: DbClient, rotaId: string, staffMemberId: string) {
  return db.rotaRow.delete({ where: { rotaId_staffMemberId: { rotaId, staffMemberId } } });
}

export function findRotaOfWeek(db: DbClient, departmentId: string, weekStart: string) {
  return db.rota.findUnique({
    where: { departmentId_weekStart: { departmentId, weekStart: weekStartDate(weekStart) } },
  });
}

export async function lockRotaUntilCommit(tx: Prisma.TransactionClient, rotaId: string) {
  await tx.$queryRaw`SELECT 1 FROM rotas WHERE id = ${rotaId}::uuid FOR NO KEY UPDATE`;
}

export function findRotasOfWeek(db: DbClient, venueId: string, weekStart: string) {
  return db.rota.findMany({
    where: { venueId, weekStart: weekStartDate(weekStart) },
    select: { departmentId: true, status: true },
  });
}

export function findRota(db: DbClient, rotaId: string) {
  return db.rota.findUniqueOrThrow({ where: { id: rotaId } });
}

export async function publishDraftRota(db: DbClient, rotaId: string, publishedAt: Date) {
  const { count } = await db.rota.updateMany({
    where: { id: rotaId, status: RotaStatus.draft },
    data: { status: RotaStatus.published, publishedAt },
  });
  return count === 1;
}

export function findActiveStaffMembersOnRota(db: DbClient, rotaId: string) {
  return db.staffMember.findMany({
    where: { archivedAt: null, shifts: { some: { rotaId } } },
  });
}

export function findStaffMembers(db: DbClient, ids: string[]) {
  return db.staffMember.findMany({ where: { id: { in: ids } } });
}

export async function findUnavailableOfVenueInWeek(db: DbClient, venueId: string, weekStart: string) {
  const ofActiveStaff = { staffMember: { venueId, archivedAt: null } };
  const [dates, everyWeek] = await Promise.all([
    db.unavailableDate.findMany({
      where: {
        ...ofActiveStaff,
        lastDate: { gte: localDateColumn(weekStart) },
        firstDate: { lte: localDateColumn(addDays(weekStart, DAYS_IN_WEEK)) },
      },
      select: unavailableDateColumns,
    }),
    db.unavailableEveryWeek.findMany({ where: ofActiveStaff, select: unavailableEveryWeekColumns }),
  ]);
  return { dates: dates.map(unavailableDateOf), everyWeek: everyWeek.map(unavailableEveryWeekOf) };
}
