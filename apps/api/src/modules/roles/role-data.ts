import type { DbClient } from '#src/lib/db.js';

export const roleColumns = { id: true, name: true, departmentId: true } as const;

function activeRole(venueId: string, id: string) {
  return { id, venueId, archivedAt: null };
}

export function findActiveRolesAmong(db: DbClient, venueId: string, ids: string[]) {
  return db.role.findMany({ where: { id: { in: ids }, venueId, archivedAt: null }, select: roleColumns });
}

export function findActiveRole(db: DbClient, venueId: string, id: string) {
  return db.role.findFirst({ where: activeRole(venueId, id), select: roleColumns });
}

export function findRole(db: DbClient, venueId: string, id: string) {
  return db.role.findFirst({ where: { id, venueId }, select: roleColumns });
}

export function findRoleNamed(db: DbClient, venueId: string, nameKey: string) {
  return db.role.findUnique({
    where: { venueId_nameKey: { venueId, nameKey } },
    select: { ...roleColumns, archivedAt: true },
  });
}
