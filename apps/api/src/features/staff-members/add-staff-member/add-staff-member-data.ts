import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { withRoles } from '#src/features/staff-members/staff-member-data.js';

export function countActiveStaffMembers(db: DbClient, venueId: string) {
  return db.staffMember.count({ where: { venueId, archivedAt: null } });
}

export function createStaffMember(db: DbClient, data: Prisma.StaffMemberUncheckedCreateInput) {
  return db.staffMember.create({ data, include: withRoles });
}
