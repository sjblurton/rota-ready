import type { Role, StaffMember, StaffMemberRole } from '@rota-ready/shared';

export function shiftRoleChoices(
  staffMember: Pick<StaffMember, 'usualRole' | 'roles'>,
  venueRoles: Pick<Role, 'id' | 'departmentId'>[],
  departmentId: string,
): StaffMemberRole[] {
  const inDepartment = new Set(
    venueRoles.filter((role) => role.departmentId === departmentId).map(({ id }) => id),
  );
  const usualFirst = [
    staffMember.usualRole,
    ...staffMember.roles.filter(({ id }) => id !== staffMember.usualRole.id),
  ];
  return usualFirst.filter(({ id }) => inDepartment.has(id));
}
