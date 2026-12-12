import type { DbClient } from '#src/lib/db.js';
import { activeStaffMember, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';

export function findActiveStaffMember(db: DbClient, key: StaffMemberKey) {
  return db.staffMember.findFirst({ where: activeStaffMember(key) });
}
