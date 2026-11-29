import type { DbClient } from '#src/lib/db.js';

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

export function renameRole(db: DbClient, venueId: string, id: string, name: string, nameKey: string) {
  return db.role.update({ where: { id, venueId }, data: { name, nameKey }, select: { id: true, name: true } });
}

export async function moveRoleAssignments(db: DbClient, venueId: string, fromId: string, intoId: string) {
  await db.shift.updateMany({ where: { venueId, roleId: fromId }, data: { roleId: intoId } });
  await db.staffMember.updateMany({ where: { venueId, usualRoleId: fromId }, data: { usualRoleId: intoId } });
  const workers = await db.staffMemberRole.findMany({ where: { roleId: fromId }, select: { staffMemberId: true } });
  await db.staffMemberRole.createMany({
    data: workers.map(({ staffMemberId }) => ({ staffMemberId, roleId: intoId })),
    skipDuplicates: true,
  });
}

export function deleteRole(db: DbClient, id: string) {
  return db.role.delete({ where: { id } });
}
