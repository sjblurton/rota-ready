import { type StaffMember, type StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { roleLabel } from '@/features/staff-members/utils/role-label/role-label';
import { canAddRole } from './can-add-role';
import { matchingRolesInOrder } from './matching-roles-in-order';

interface UseRolePickerInput {
  venueId: string;
  roleId: string;
  onChange: (roleId: string) => void;
  staffMember: Pick<StaffMember, 'usualRole' | 'roles'> | undefined;
  currentRole: StaffMemberRole | undefined;
  departmentInView: string | undefined;
  onlyDepartment: string | undefined;
}

export function useRolePicker({
  venueId,
  roleId,
  onChange,
  staffMember,
  currentRole,
  departmentInView,
  onlyDepartment,
}: UseRolePickerInput) {
  const { t } = useTranslation();
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const activeRoles = onlyDepartment
    ? venueRoles.filter(({ departmentId }) => departmentId === onlyDepartment)
    : venueRoles;
  const roles: StaffMemberRole[] =
    currentRole && activeRoles.every((role) => role.id !== currentRole.id)
      ? [...activeRoles, currentRole]
      : activeRoles;
  const usualRole = staffMember?.usualRole;
  const chosen = roles.find((role) => role.id === roleId) ?? (roleId ? undefined : usualRole);
  const typed = search.trim();
  const matching = matchingRolesInOrder({ typed, roles, activeRoles, staffMember, departmentInView });
  const canAdd = canAddRole({ typed, roles, venueRoles });

  function nameOf(role: StaffMemberRole) {
    return roleLabel(t, role, usualRole);
  }

  function choose(chosenId: string) {
    onChange(chosenId);
    setSearch('');
    setOpen(false);
  }

  const roleMutation = useAddRole(venueId, { onSuccess: (role) => choose(role.id) });

  return {
    open,
    setOpen,
    search,
    setSearch,
    chosen,
    typed,
    matching,
    canAdd,
    departments,
    roleMutation,
    nameOf,
    choose,
  };
}
