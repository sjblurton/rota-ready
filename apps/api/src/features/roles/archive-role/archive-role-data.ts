import type { DbClient } from '#src/lib/db.js';

export async function isUsualRoleOfActiveStaff(db: DbClient, roleId: string) {
  return (await db.staffMember.count({ where: { usualRoleId: roleId, archivedAt: null } })) > 0;
}

export async function archiveRole(db: DbClient, id: string, archivedAt: Date) {
  await db.staffMemberRole.deleteMany({ where: { roleId: id } });
  await db.role.update({ where: { id }, data: { archivedAt } });
}
