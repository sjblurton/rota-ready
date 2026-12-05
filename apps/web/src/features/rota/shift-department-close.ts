import type { DepartmentClose, ShiftDepartmentChoice, StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useDepartmentCloses } from '@/features/opening-hours/opening-hours-queries';
import type { RotaRef } from '@/features/rota/rota-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';

export type CloseOfShiftDepartment = (choice: ShiftDepartmentChoice) => DepartmentClose;

export function useCloseOfNewShiftDepartment(rotaRef: RotaRef, staffMembers: StaffMember[]): CloseOfShiftDepartment {
  const closeOf = useDepartmentCloses(rotaRef.venueId);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  return ({ staffMemberId, roleId }) => {
    const usualRoleId = staffMembers.find(({ id }) => id === staffMemberId)?.usualRole.id;
    const role = roles.find(({ id }) => id === (roleId ?? usualRoleId));
    return closeOf(role?.departmentId ?? rotaRef.departmentId);
  };
}

export function useCloseOfRotaDepartment(rotaRef: RotaRef): CloseOfShiftDepartment {
  const closeOf = useDepartmentCloses(rotaRef.venueId);
  return () => closeOf(rotaRef.departmentId);
}
