import type { DbClient } from '#src/lib/db.js';
import { editableDepartmentOf, worksInOrIsListedOn } from '#src/modules/staff-members/editable-staff.js';
import { withRoles } from '#src/modules/staff-members/staff-member-data.js';

export function findActiveStaffMembers(db: DbClient, venueId: string) {
  return db.staffMember.findMany({ where: { venueId, archivedAt: null }, include: withRoles });
}

type FindStaffMembersOfEditorArguments = { venueId: string; userId: string };

export function findStaffMembersOfEditor(db: DbClient, { venueId, userId }: FindStaffMembersOfEditorArguments) {
  return db.staffMember.findMany({
    where: { venueId, archivedAt: null, ...worksInOrIsListedOn(editableDepartmentOf(userId)) },
    include: withRoles,
  });
}

export async function findRoleIdsOfEditor(db: DbClient, { venueId, userId }: FindStaffMembersOfEditorArguments) {
  const roles = await db.role.findMany({
    where: { venueId, department: editableDepartmentOf(userId) },
    select: { id: true },
  });
  return new Set(roles.map(({ id }) => id));
}
