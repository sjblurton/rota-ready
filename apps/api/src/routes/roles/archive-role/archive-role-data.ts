import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { raiseStaffMemberVersions } from '#src/modules/staff-members/staff-member-data.js';

export async function isUsualRoleOfActiveStaff(db: DbClient, roleId: string) {
  return (await db.staffMember.count({ where: { usualRoleId: roleId, archivedAt: null } })) > 0;
}

type ArchiveRoleArguments = { venueId: string; id: string; archivedAt: Date };

export async function archiveRole(db: Prisma.TransactionClient, { venueId, id, archivedAt }: ArchiveRoleArguments) {
  await raiseStaffMemberVersions(db, venueId, { roles: { some: { roleId: id } } });
  await db.staffMemberRole.deleteMany({ where: { roleId: id } });
  await db.role.update({ where: { id }, data: { archivedAt } });
}
