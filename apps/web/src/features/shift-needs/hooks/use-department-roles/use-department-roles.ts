import { useSuspenseQuery } from '@tanstack/react-query';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function useDepartmentRoles({ venueId, departmentId }: DepartmentRef) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return roles.filter((role) => role.departmentId === departmentId);
}
