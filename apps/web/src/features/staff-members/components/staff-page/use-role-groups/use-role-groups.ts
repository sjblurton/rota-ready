import type { Department, Role, StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

interface RoleGroup {
  department: Department | null;
  roles: StaffMemberRole[];
}

export function useRoleGroups(venueId: string, staffMember: StaffMember): RoleGroup[] {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  if (departments.length < 2) {
    return [{ department: null, roles: usualRoleFirst(staffMember) }];
  }
  return departmentsWorkedBy(staffMember, departments, roles);
}

export function usualRoleFirst(staffMember: StaffMember): StaffMemberRole[] {
  return [staffMember.usualRole, ...staffMember.roles.filter((role) => role.id !== staffMember.usualRole.id)];
}

function departmentsWorkedBy(staffMember: StaffMember, departments: Department[], roles: Role[]): RoleGroup[] {
  const departmentIdOf = new Map(roles.map((role) => [role.id, role.departmentId]));
  const worked = departments
    .map((department) => ({
      department,
      roles: usualRoleFirst(staffMember).filter((role) => departmentIdOf.get(role.id) === department.id),
    }))
    .filter(({ roles: held }) => held.length > 0);
  return usualDepartmentFirst(worked, staffMember.usualRole.id);
}

function usualDepartmentFirst(groups: RoleGroup[], usualRoleId: string): RoleGroup[] {
  const hasUsualRole = ({ roles }: RoleGroup) => roles.some((role) => role.id === usualRoleId);
  return [...groups.filter(hasUsualRole), ...groups.filter((group) => !hasUsualRole(group))];
}
