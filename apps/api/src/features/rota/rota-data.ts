import { RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export function weekStartDate(weekStart: string): Date {
  return new Date(`${weekStart}T00:00:00Z`);
}

export interface RotaDepartment {
  id: string;
  venueId: string;
}

export async function findOrCreateRota(db: DbClient, department: RotaDepartment, weekStart: string) {
  const key = { departmentId: department.id, weekStart: weekStartDate(weekStart) };
  await db.rota.createMany({ data: [{ ...key, venueId: department.venueId }], skipDuplicates: true });
  return db.rota.findUniqueOrThrow({ where: { departmentId_weekStart: key } });
}

export function findRotaOfWeek(db: DbClient, departmentId: string, weekStart: string) {
  return db.rota.findUnique({ where: { departmentId_weekStart: { departmentId, weekStart: weekStartDate(weekStart) } } });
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

export function markShiftsOfRotaNotified(db: DbClient, rotaId: string) {
  return db.$executeRaw`
    UPDATE shifts
    SET notified_staff_member_id = staff_member_id, notified_starts_at = starts_at, notified_ends_at = ends_at,
      notified_until_close = until_close
    WHERE rota_id = ${rotaId}::uuid
  `;
}
