import type { DbClient } from '#src/lib/db.js';
import { departmentsWorkedBy } from '#src/modules/staff-links/staff-link-data.js';

type FindDepartmentWorkedByArguments = { venueId: string; staffMemberId: string; departmentId: string };

export function findDepartmentWorkedBy(
  db: DbClient,
  { departmentId, ...staffMember }: FindDepartmentWorkedByArguments,
) {
  return db.department.findFirst({
    where: { id: departmentId, ...departmentsWorkedBy(staffMember) },
    select: { id: true },
  });
}

type FindRoleHoldersArguments = { venueId: string; departmentId: string };

export function findRoleHolders(db: DbClient, { venueId, departmentId }: FindRoleHoldersArguments) {
  const roleOfDepartment = { departmentId, archivedAt: null };
  return db.staffMember.findMany({
    where: { venueId, archivedAt: null, roles: { some: { role: roleOfDepartment } } },
    select: {
      id: true,
      name: true,
      usualRoleId: true,
      roles: {
        where: { role: roleOfDepartment },
        orderBy: { role: { nameKey: 'asc' } },
        select: { role: { select: { id: true, name: true } } },
      },
    },
  });
}

export type RoleHolder = Awaited<ReturnType<typeof findRoleHolders>>[number];
