import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { ofActiveRoleIn, shiftNeedColumns, shiftNeedOf } from '#src/modules/shift-needs/shift-need-data.js';

export async function findShiftNeedsWithRole(db: DbClient, department: DepartmentKey) {
  const rows = await db.shiftNeed.findMany({
    where: ofActiveRoleIn(department),
    orderBy: [{ createdAt: 'asc' }],
    select: { ...shiftNeedColumns, role: { select: { name: true } } },
  });
  return rows.map(({ role, ...row }) => ({ ...shiftNeedOf(row), role: role.name }));
}

type FindStaffWithRolesArguments = { venueId: string; roleIds: string[] };

export function findStaffWithRoles(db: DbClient, { venueId, roleIds }: FindStaffWithRolesArguments) {
  return db.staffMember.findMany({
    where: { venueId, archivedAt: null, roles: { some: { roleId: { in: roleIds } } } },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, maximumMinutes: true, roles: { select: { roleId: true } } },
  });
}

type FindShiftsOfDepartmentWeekArguments = { departmentId: string; weekStart: string };

export function findShiftsOfDepartmentWeek(
  db: DbClient,
  { departmentId, weekStart }: FindShiftsOfDepartmentWeekArguments,
) {
  return db.shift.findMany({
    where: { departmentId, deletedAt: null, rota: { weekStart: localDateColumn(weekStart) } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, roleId: true, startsAt: true, endsAt: true, untilClose: true },
  });
}
