import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/modules/roles/role-data.js';

export function renameRole(db: DbClient, { id, name, nameKey }: { id: string; name: string; nameKey: string }) {
  return db.role.update({ where: { id }, data: { name, nameKey }, select: roleColumns });
}
