import type { DbClient } from '#src/lib/db.js';

type FindDepartmentIdsWithAccessArgs = { userId: string; venueId: string };

export async function findDepartmentIdsWithAccess(db: DbClient, { userId, venueId }: FindDepartmentIdsWithAccessArgs) {
  const rows = await db.departmentAccess.findMany({
    where: { userId, department: { venueId } },
    select: { departmentId: true },
  });
  return rows.map(({ departmentId }) => departmentId);
}
