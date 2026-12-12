import type { DbClient } from '#src/lib/db.js';
import { withRoles } from '#src/features/staff-members/staff-member-data.js';

export function findActiveStaffMembers(db: DbClient, venueId: string) {
  return db.staffMember.findMany({ where: { venueId, archivedAt: null }, include: withRoles });
}
