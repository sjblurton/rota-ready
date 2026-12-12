import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/features/roles/role-data.js';

export function moveRoleToDepartment(db: DbClient, id: string, departmentId: string) {
  return db.role.update({ where: { id }, data: { departmentId }, select: roleColumns });
}
