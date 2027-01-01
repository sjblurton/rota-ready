import type { DbClient } from '#src/lib/db.js';
import { editableDepartmentOf } from '#src/modules/staff-members/editable-staff.js';
import { roleColumns } from '#src/modules/roles/role-data.js';

type FindActiveRolesArguments = { venueId: string; managerUserId: string | null };

export function findActiveRoles(db: DbClient, { venueId, managerUserId }: FindActiveRolesArguments) {
  return db.role.findMany({
    where: { venueId, archivedAt: null, ...(managerUserId && { department: editableDepartmentOf(managerUserId) }) },
    select: roleColumns,
  });
}
