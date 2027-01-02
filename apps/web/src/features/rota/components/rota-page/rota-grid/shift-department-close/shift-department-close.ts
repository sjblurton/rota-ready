import {
  DEFAULT_CLOSE_DOWN_MINUTES,
  type ShiftDepartmentChoice,
  type StaffMember,
  type WeekCloses,
} from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsDepartmentNamed } from '@/features/rota/hooks/use-is-department-named/use-is-department-named';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export interface ShiftDepartmentClose extends WeekCloses {
  departmentId: string;
  departmentNameIfShown: string | null;
}

export type CloseOfShiftDepartment = (choice: ShiftDepartmentChoice) => ShiftDepartmentClose;

function useShiftDepartmentCloses(rotaRef: RotaRef): (departmentId: string) => ShiftDepartmentClose {
  const { closes, timeZone } = useRotaWeek(rotaRef);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const isDepartmentNamed = useIsDepartmentNamed(rotaRef.venueId);
  return (departmentId) => {
    const departmentCloses = closes.find((each) => each.departmentId === departmentId);
    return {
      departmentId,
      timeZone,
      closeDownMinutes: departmentCloses?.closeDownMinutes ?? DEFAULT_CLOSE_DOWN_MINUTES,
      days: departmentCloses?.days ?? [],
      departmentNameIfShown: isDepartmentNamed
        ? (departments.find(({ id }) => id === departmentId)?.name ?? null)
        : null,
    };
  };
}

export function useCloseOfNewShiftDepartment(rotaRef: RotaRef, staffMembers: StaffMember[]): CloseOfShiftDepartment {
  const closeOf = useShiftDepartmentCloses(rotaRef);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  return ({ staffMemberId, roleId }) => {
    const usualRoleId = staffMembers.find(({ id }) => id === staffMemberId)?.usualRole.id;
    const role = roles.find(({ id }) => id === (roleId ?? usualRoleId));
    return closeOf(role?.departmentId ?? rotaRef.departmentId);
  };
}

export function useCloseOfRotaDepartment(rotaRef: RotaRef): CloseOfShiftDepartment {
  const closeOf = useShiftDepartmentCloses(rotaRef);
  return () => closeOf(rotaRef.departmentId);
}
