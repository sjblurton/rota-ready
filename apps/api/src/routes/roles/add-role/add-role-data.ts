import type { DbClient } from '#src/lib/db.js';
import { roleColumns } from '#src/modules/roles/role-data.js';

export function countActiveRoles(db: DbClient, venueId: string) {
  return db.role.count({ where: { venueId, archivedAt: null } });
}

type CreateRoleArgs = { venueId: string; departmentId: string; name: string; nameKey: string };

export function createRole(db: DbClient, { venueId, departmentId, name, nameKey }: CreateRoleArgs) {
  return db.role.create({ data: { venueId, departmentId, name, nameKey }, select: roleColumns });
}

type RestoreRoleArgs = { id: string; departmentId: string; name: string };

export function restoreRole(db: DbClient, { id, departmentId, name }: RestoreRoleArgs) {
  return db.role.update({ where: { id }, data: { name, departmentId, archivedAt: null }, select: roleColumns });
}
