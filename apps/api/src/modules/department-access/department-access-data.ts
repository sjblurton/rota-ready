import type { DbClient } from '#src/lib/db.js';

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

type CanEditAnyDepartmentArguments = { userId: string; venueId: string };

export async function canEditAnyDepartment(db: DbClient, { userId, venueId }: CanEditAnyDepartmentArguments) {
  const row = await db.departmentAccess.findFirst({
    where: { userId, level: 'edit', department: { venueId, archivedAt: null } },
    select: { departmentId: true },
  });
  return row !== null;
}
