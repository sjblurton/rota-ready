import type { DbClient } from '#src/lib/db.js';
import { withRoleDepartmentAndRota } from '#src/modules/staff-links/staff-link-data.js';

export function findShift(db: DbClient, id: string) {
  return db.shift.findUniqueOrThrow({ where: { id }, include: withRoleDepartmentAndRota });
}
