import type { DbClient } from '#src/lib/db.js';

export function fillRolesFromText(db: DbClient, venueId: string) {
  return db.$executeRaw`SELECT private.fill_roles_from_text(${venueId}::uuid)`;
}

export function findRoles(db: DbClient, venueId: string) {
  return db.role.findMany({ where: { venueId }, select: { id: true, name: true } });
}

export function findRole(db: DbClient, venueId: string, id: string) {
  return db.role.findFirst({ where: { id, venueId }, select: { id: true, name: true } });
}

export function countRoles(db: DbClient, venueId: string) {
  return db.role.count({ where: { venueId } });
}

export function createRole(db: DbClient, venueId: string, name: string, nameKey: string) {
  return db.role.create({ data: { venueId, name, nameKey }, select: { id: true, name: true } });
}
