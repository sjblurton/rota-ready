import { departmentAccessLevel } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { activeStaffMember, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';

export function findActiveStaffMember(db: DbClient, key: StaffMemberKey) {
  return db.staffMember.findFirst({ where: activeStaffMember(key), select: { id: true } });
}

type FindStaffMemberEditableByArguments = { key: StaffMemberKey; userId: string };

const editableDepartment = (userId: string) => ({
  archivedAt: null,
  access: { some: { userId, level: departmentAccessLevel.edit } },
});

export function findStaffMemberEditableBy(db: DbClient, { key, userId }: FindStaffMemberEditableByArguments) {
  const department = editableDepartment(userId);
  return db.staffMember.findFirst({
    where: {
      ...activeStaffMember(key),
      OR: [
        { roles: { some: { role: { department } } } },
        { rotaRows: { some: { rota: { department } } } },
        { shifts: { some: { rota: { department } } } },
      ],
    },
    select: { id: true },
  });
}
