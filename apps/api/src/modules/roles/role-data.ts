import type { DbClient } from '#src/lib/db.js';

export const roleColumns = { id: true, name: true, departmentId: true } as const;

type ActiveRoleArguments = { venueId: string; id: string };

function activeRole({ venueId, id }: ActiveRoleArguments) {
  return { id, venueId, archivedAt: null };
}

export function findActiveRolesAmong(db: DbClient, venueId: string, ids: string[]) {
  return db.role.findMany({ where: { id: { in: ids }, venueId, archivedAt: null }, select: roleColumns });
}

type FindActiveRoleArguments = { venueId: string; id: string };

export function findActiveRole(db: DbClient, { venueId, id }: FindActiveRoleArguments) {
  return db.role.findFirst({ where: activeRole({ venueId, id }), select: roleColumns });
}

type FindRoleArguments = { venueId: string; id: string };

export function findRole(db: DbClient, { venueId, id }: FindRoleArguments) {
  return db.role.findFirst({ where: { id, venueId }, select: roleColumns });
}

type FindRoleNamedArguments = { venueId: string; nameKey: string };

export function findRoleNamed(db: DbClient, { venueId, nameKey }: FindRoleNamedArguments) {
  return db.role.findUnique({
    where: { venueId_nameKey: { venueId, nameKey } },
    select: { ...roleColumns, archivedAt: true },
  });
}
