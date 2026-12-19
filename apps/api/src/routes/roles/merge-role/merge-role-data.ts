import type { DbClient } from '#src/lib/db.js';

export async function moveRoleAssignments(
  db: DbClient,
  { venueId, fromId, intoId }: { venueId: string; fromId: string; intoId: string },
) {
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
