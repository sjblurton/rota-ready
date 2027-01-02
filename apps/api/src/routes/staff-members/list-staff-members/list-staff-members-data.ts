import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { editableDepartmentOf } from '#src/modules/staff-members/editable-staff.js';
import { withRoles } from '#src/modules/staff-members/staff-member-data.js';

function worksInOrIsListedOn(department: Prisma.DepartmentWhereInput): Prisma.StaffMemberWhereInput {
  return {
    OR: [
      { roles: { some: { role: { archivedAt: null, department } } } },
      { rotaRows: { some: { rota: { department } } } },
      { shifts: { some: { rota: { department } } } },
      { notifiedShifts: { some: { rota: { department } } } },
    ],
  };
}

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
