import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/modules/roles/role-data.js';

type MoveRoleToDepartmentArgs = { id: string; departmentId: string };

export function moveRoleToDepartment(db: DbClient, { id, departmentId }: MoveRoleToDepartmentArgs) {
  return db.role.update({ where: { id }, data: { departmentId }, select: roleColumns });
}
