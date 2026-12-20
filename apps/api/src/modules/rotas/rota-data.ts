import { addDays } from '@rota-ready/shared';
import { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { unavailableDateColumns, unavailableDateOf } from '#src/modules/unavailable-dates/unavailable-date-data.js';
import {
  unavailableEveryWeekColumns,
  unavailableEveryWeekOf,
} from '#src/modules/unavailable-every-week/unavailable-every-week-data.js';

const DAYS_IN_WEEK = 7;

export function weekStartDate(weekStart: string): Date {
  return new Date(`${weekStart}T00:00:00Z`);
}

export interface RotaDepartment {
  id: string;
  venueId: string;
}

function startingStaffCtes(department: RotaDepartment, weekStart: string) {
  return Prisma.sql`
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
    ),
    active_starting_staff AS (
      SELECT staff_members.id AS staff_member_id
      FROM (SELECT * FROM carried_over UNION SELECT * FROM working_the_departments_roles) starting
      JOIN staff_members ON staff_members.id = starting.staff_member_id AND staff_members.archived_at IS NULL
    )`;
}

export async function startingStaffOf(db: DbClient, department: RotaDepartment, weekStart: string) {
  const rows = await db.$queryRaw<{ staff_member_id: string }[]>`
    WITH ${startingStaffCtes(department, weekStart)}
    SELECT staff_member_id FROM active_starting_staff ORDER BY staff_member_id`;
  return rows.map(({ staff_member_id }) => staff_member_id);
}

export async function findOrStartRota(db: DbClient, department: RotaDepartment, weekStart: string) {
  await db.$executeRaw`
    WITH created AS (
      INSERT INTO rotas (id, venue_id, department_id, week_start)
      VALUES (gen_random_uuid(), ${department.venueId}::uuid, ${department.id}::uuid, ${weekStart}::date)
      ON CONFLICT (department_id, week_start) DO NOTHING
      RETURNING id
    ),
    ${startingStaffCtes(department, weekStart)}
    INSERT INTO rota_rows (rota_id, staff_member_id)
    SELECT created.id, active_starting_staff.staff_member_id
    FROM created
    CROSS JOIN active_starting_staff`;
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

export function addRotaRows(db: DbClient, rotaId: string, staffMemberIds: Iterable<string>) {
  return db.rotaRow.createMany({
    data: [...new Set(staffMemberIds)].map((staffMemberId) => ({ rotaId, staffMemberId })),
    skipDuplicates: true,
  });
}

type HasRotaRowArguments = { rotaId: string; staffMemberId: string };

export async function hasRotaRow(db: DbClient, { rotaId, staffMemberId }: HasRotaRowArguments) {
  return (await db.rotaRow.count({ where: { rotaId, staffMemberId } })) === 1;
}

type DeleteRotaRowArguments = { rotaId: string; staffMemberId: string };

export function deleteRotaRow(db: DbClient, { rotaId, staffMemberId }: DeleteRotaRowArguments) {
  return db.rotaRow.delete({ where: { rotaId_staffMemberId: { rotaId, staffMemberId } } });
}

export function findRota(db: DbClient, rotaId: string) {
  return db.rota.findUniqueOrThrow({ where: { id: rotaId } });
}

type FindRotaOfWeekArguments = { departmentId: string; weekStart: string };

export function findRotaOfWeek(db: DbClient, { departmentId, weekStart }: FindRotaOfWeekArguments) {
  return db.rota.findUnique({
    where: { departmentId_weekStart: { departmentId, weekStart: weekStartDate(weekStart) } },
  });
}

export async function lockRotaUntilCommit(tx: Prisma.TransactionClient, rotaId: string) {
  await tx.$queryRaw`SELECT 1 FROM rotas WHERE id = ${rotaId}::uuid FOR NO KEY UPDATE`;
}

export async function lockRotasUntilCommit(tx: Prisma.TransactionClient, rotaIds: string[]) {
  if (rotaIds.length === 0) {
    return;
  }
  await tx.$queryRaw`
    SELECT id FROM rotas WHERE id IN (${Prisma.join(rotaIds.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY id FOR NO KEY UPDATE
  `;
}

export async function lockPublishedRotasOfDepartmentUntilCommit(tx: Prisma.TransactionClient, departmentId: string) {
  await tx.$queryRaw`
    SELECT id FROM rotas WHERE department_id = ${departmentId}::uuid AND status = 'published'
    ORDER BY id FOR NO KEY UPDATE
  `;
}

type FindRotasOfWeekArguments = { venueId: string; weekStart: string };

export function findRotasOfWeek(db: DbClient, { venueId, weekStart }: FindRotasOfWeekArguments) {
  return db.rota.findMany({
    where: { venueId, weekStart: weekStartDate(weekStart) },
    select: { departmentId: true, status: true },
  });
}

export function findStaffMembers(db: DbClient, ids: string[]) {
  return db.staffMember.findMany({ where: { id: { in: ids } } });
}

type FindUnavailableOfVenueInWeekArguments = { venueId: string; weekStart: string };

export async function findUnavailableOfVenueInWeek(
  db: DbClient,
  { venueId, weekStart }: FindUnavailableOfVenueInWeekArguments,
) {
  const ofActiveStaff = { staffMember: { venueId, archivedAt: null } };
  const weekAfter = addDays(weekStart, DAYS_IN_WEEK);
  const [dates, everyWeek] = await Promise.all([
    db.unavailableDate.findMany({
      where: {
        ...ofActiveStaff,
        lastDate: { gte: localDateColumn(weekStart) },
        firstDate: { lte: localDateColumn(weekAfter) },
      },
      select: unavailableDateColumns,
    }),
    db.unavailableEveryWeek.findMany({ where: ofActiveStaff, select: unavailableEveryWeekColumns }),
  ]);
  return { dates: dates.map(unavailableDateOf), everyWeek: everyWeek.map(unavailableEveryWeekOf) };
}
