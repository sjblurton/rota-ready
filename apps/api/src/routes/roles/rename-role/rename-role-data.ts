import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/modules/roles/role-data.js';

type RenameRoleArgs = { id: string; name: string; nameKey: string };

export function renameRole(db: DbClient, { id, name, nameKey }: RenameRoleArgs) {
  return db.role.update({ where: { id }, data: { name, nameKey }, select: roleColumns });
}
