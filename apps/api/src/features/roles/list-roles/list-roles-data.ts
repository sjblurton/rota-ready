import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/features/roles/role-data.js';

export function findActiveRoles(db: DbClient, venueId: string) {
  return db.role.findMany({ where: { venueId, archivedAt: null }, select: roleColumns });
}
