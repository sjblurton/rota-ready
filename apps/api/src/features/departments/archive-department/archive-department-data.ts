import type { DbClient } from '#src/lib/db.js';

export async function hasActiveRoles(db: DbClient, departmentId: string) {
  return (await db.role.count({ where: { departmentId, archivedAt: null }, take: 1 })) > 0;
}

export async function hasShiftEndingAfter(db: DbClient, departmentId: string, instant: Date) {
  const shift = await db.shift.findFirst({
    where: { departmentId, deletedAt: null, endsAt: { gt: instant } },
    select: { id: true },
  });
  return shift !== null;
}

export async function archiveDepartment(db: DbClient, id: string, archivedAt: Date) {
  await db.department.update({ where: { id }, data: { archivedAt } });
}
