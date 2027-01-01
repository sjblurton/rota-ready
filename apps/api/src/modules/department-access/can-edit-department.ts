import { departmentAccessLevel } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

type CanEditDepartmentArguments = { userId: string; departmentId: string };

export async function canEditDepartment(db: DbClient, { userId, departmentId }: CanEditDepartmentArguments) {
  const found = await db.departmentAccess.count({ where: { userId, departmentId, level: departmentAccessLevel.edit } });
  return found > 0;
}
