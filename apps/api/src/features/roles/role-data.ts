import type { DbClient } from '#src/lib/db.js';

const roleColumns = { id: true, name: true, departmentId: true } as const;

function activeRole(venueId: string, id: string) {
  return { id, venueId, archivedAt: null };
}

export function findActiveRoles(db: DbClient, venueId: string) {
  return db.role.findMany({ where: { venueId, archivedAt: null }, select: roleColumns });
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

export function countActiveRoles(db: DbClient, venueId: string) {
  return db.role.count({ where: { venueId, archivedAt: null } });
}

export function createRole(db: DbClient, venueId: string, departmentId: string, name: string, nameKey: string) {
  return db.role.create({ data: { venueId, departmentId, name, nameKey }, select: roleColumns });
}

export function restoreRole(db: DbClient, id: string, departmentId: string, name: string) {
  return db.role.update({ where: { id }, data: { name, departmentId, archivedAt: null }, select: roleColumns });
}

export function renameRole(db: DbClient, id: string, name: string, nameKey: string) {
  return db.role.update({ where: { id }, data: { name, nameKey }, select: roleColumns });
}

export function moveRoleToDepartment(db: DbClient, id: string, departmentId: string) {
  return db.role.update({ where: { id }, data: { departmentId }, select: roleColumns });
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

export async function isUsualRoleOfActiveStaff(db: DbClient, roleId: string) {
  return (await db.staffMember.count({ where: { usualRoleId: roleId, archivedAt: null } })) > 0;
}

export async function archiveRole(db: DbClient, id: string, archivedAt: Date) {
  await db.staffMemberRole.deleteMany({ where: { roleId: id } });
  await db.role.update({ where: { id }, data: { archivedAt } });
}
