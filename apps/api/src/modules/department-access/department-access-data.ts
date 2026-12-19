import type { DbClient } from '#src/lib/db.js';

export async function findDepartmentIdsWithAccess(db: DbClient, userId: string, venueId: string) {
  const rows = await db.departmentAccess.findMany({
    where: { userId, department: { venueId } },
    select: { departmentId: true },
  });
  return rows.map(({ departmentId }) => departmentId);
}
