import type { DbClient } from '#src/lib/db.js';
import { DepartmentAccessLevel } from '#src/generated/prisma/client.js';

type FindDepartmentIdsWithAccessArguments = { userId: string; venueId: string };

export async function findDepartmentIdsWithAccess(
  db: DbClient,
  { userId, venueId }: FindDepartmentIdsWithAccessArguments,
) {
  const rows = await db.departmentAccess.findMany({
    where: { userId, department: { venueId } },
    select: { departmentId: true },
  });
  return rows.map(({ departmentId }) => departmentId);
}

export async function hasEditAccessInVenue(db: DbClient, { userId, venueId }: FindDepartmentIdsWithAccessArguments) {
  const rows = await db.departmentAccess.count({
    where: { userId, level: DepartmentAccessLevel.edit, department: { venueId, archivedAt: null } },
  });
  return rows > 0;
}
