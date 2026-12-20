import { roleNameKey, type Role, type StaffMember, type StaffMemberRole } from '@rota-ready/shared';

interface MatchingRolesInput {
  typed: string;
  roles: StaffMemberRole[];
  activeRoles: Role[];
  staffMember: Pick<StaffMember, 'usualRole' | 'roles'> | undefined;
  departmentInView: string | undefined;
}

export function matchingRolesInOrder({
  typed,
  roles,
  activeRoles,
  staffMember,
  departmentInView,
}: MatchingRolesInput): StaffMemberRole[] {
  const typedKey = roleNameKey(typed);
  const usualRole = staffMember?.usualRole;

  function isInDepartmentInView(role: StaffMemberRole) {
    return (
      departmentInView === undefined ||
      activeRoles.some(({ id, departmentId }) => id === role.id && departmentId === departmentInView)
    );
  }

  function listOrder(role: StaffMemberRole) {
    const afterDepartmentInView = isInDepartmentInView(role) ? 0 : 3;
    if (role.id === usualRole?.id) {
      return afterDepartmentInView;
    }
    return afterDepartmentInView + (staffMember?.roles.some(({ id }) => id === role.id) ? 1 : 2);
  }

  return roles
    .filter((role) => roleNameKey(role.name).includes(typedKey))
    .toSorted((a, b) => listOrder(a) - listOrder(b));
}
