import { departmentAccessLevel } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

type FindDepartmentIdsWithAccessArguments = { userId: string; venueId: string };

export async function findDepartmentIdsWithAccess(
  db: DbClient,
  { userId, venueId }: FindDepartmentIdsWithAccessArguments,
) {
  const rows = await db.departmentAccess.findMany({
    where: { userId, department: { venueId, archivedAt: null } },
    select: { departmentId: true },
  });
  return rows.map(({ departmentId }) => departmentId);
}

export async function findDepartmentIdsWithEditAccess(
  db: DbClient,
  { userId, venueId }: FindDepartmentIdsWithAccessArguments,
) {
  const rows = await db.departmentAccess.findMany({
    where: { userId, level: departmentAccessLevel.edit, department: { venueId } },
    select: { departmentId: true },
  });
  return rows.map(({ departmentId }) => departmentId);
}

export async function hasEditAccessInVenue(db: DbClient, { userId, venueId }: FindDepartmentIdsWithAccessArguments) {
  const rows = await db.departmentAccess.count({
    where: { userId, level: departmentAccessLevel.edit, department: { venueId, archivedAt: null } },
  });
  return rows > 0;
}
