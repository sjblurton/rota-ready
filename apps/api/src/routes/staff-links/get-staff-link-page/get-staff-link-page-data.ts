import type { DbClient } from '#src/lib/db.js';
import { departmentsWorkedBy } from '#src/modules/staff-links/staff-link-data.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';

export function findDepartmentsToOpen(db: DbClient, { id, venueId, usualRoleId }: LinkedStaffMember) {
  return db.department.findMany({
    where: departmentsWorkedBy({ venueId, staffMemberId: id }),
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, roles: { where: { id: usualRoleId }, select: { id: true } } },
  });
}
