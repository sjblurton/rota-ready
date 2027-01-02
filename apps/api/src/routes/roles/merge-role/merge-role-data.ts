import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { raiseStaffMemberVersions } from '#src/modules/staff-members/staff-member-data.js';

type MoveRoleAssignmentsArguments = { venueId: string; fromId: string; intoId: string };

export async function moveRoleAssignments(
  db: Prisma.TransactionClient,
  { venueId, fromId, intoId }: MoveRoleAssignmentsArguments,
) {
  await raiseStaffMemberVersions(db, venueId, {
    OR: [{ usualRoleId: fromId }, { roles: { some: { roleId: fromId } } }],
  });
  await db.shift.updateMany({
    where: { venueId, roleId: fromId },
    data: { roleId: intoId, version: { increment: 1 } },
  });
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
