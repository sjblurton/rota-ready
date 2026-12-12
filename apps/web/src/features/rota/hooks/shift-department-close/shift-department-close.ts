import type { DepartmentClose, ShiftDepartmentChoice, StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useDepartmentCloses } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export interface ShiftDepartmentClose extends DepartmentClose {
  departmentNameIfSeveral: string | null;
}

export type CloseOfShiftDepartment = (choice: ShiftDepartmentChoice) => ShiftDepartmentClose;

function useShiftDepartmentCloses(venueId: string): (departmentId: string) => ShiftDepartmentClose {
  const closeOf = useDepartmentCloses(venueId);
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  return (departmentId) => ({
    ...closeOf(departmentId),
    departmentNameIfSeveral:
      departments.length > 1 ? (departments.find(({ id }) => id === departmentId)?.name ?? null) : null,
  });
}

export function useCloseOfNewShiftDepartment(rotaRef: RotaRef, staffMembers: StaffMember[]): CloseOfShiftDepartment {
  const closeOf = useShiftDepartmentCloses(rotaRef.venueId);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  return ({ staffMemberId, roleId }) => {
    const usualRoleId = staffMembers.find(({ id }) => id === staffMemberId)?.usualRole.id;
    const role = roles.find(({ id }) => id === (roleId ?? usualRoleId));
    return closeOf(role?.departmentId ?? rotaRef.departmentId);
  };
}

export function useCloseOfRotaDepartment(rotaRef: RotaRef): CloseOfShiftDepartment {
  const closeOf = useShiftDepartmentCloses(rotaRef.venueId);
  return () => closeOf(rotaRef.departmentId);
}
