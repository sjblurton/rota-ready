import { type StaffMember, type StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { roleLabel } from '@/features/staff-members/utils/role-label/role-label';
import { useOneAtATime } from '@/lib/use-one-at-a-time/use-one-at-a-time';
import { canAddRole } from './can-add-role';
import { matchingRolesInOrder } from './matching-roles-in-order';
import { activeRolesToOffer, rolesToOffer } from './roles-to-offer';

interface UseRolePickerInput {
  venueId: string;
  roleId: string;
  onChange: (roleId: string) => void;
  staffMember: Pick<StaffMember, 'usualRole' | 'roles'> | undefined;
  currentRole: StaffMemberRole | undefined;
  departmentInView: string | undefined;
  onlyDepartment: string | undefined;
}

type RoleOptionsInput = Pick<
  UseRolePickerInput,
  'venueId' | 'roleId' | 'staffMember' | 'currentRole' | 'departmentInView' | 'onlyDepartment'
> & { typed: string };

function useRoleOptions({
  venueId,
  roleId,
  staffMember,
  currentRole,
  departmentInView,
  onlyDepartment,
  typed,
}: RoleOptionsInput) {
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const activeRoles = activeRolesToOffer({ venueRoles, onlyDepartment });
  const roles = rolesToOffer({ venueRoles, onlyDepartment, currentRole });
  const usualRole = staffMember?.usualRole;
  return {
    departments,
    usualRole,
    chosen: roles.find((role) => role.id === roleId) ?? (roleId ? undefined : usualRole),
    matching: matchingRolesInOrder({ typed, roles, activeRoles, staffMember, departmentInView }),
    canAdd: canAddRole({ typed, roles, venueRoles }),
  };
}

function usePickerSearch(onChange: (roleId: string) => void) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  function choose(chosenId: string) {
    onChange(chosenId);
    setSearch('');
    setOpen(false);
  }

  return { open, setOpen, search, setSearch, typed: search.trim(), choose };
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
  const { open, setOpen, search, setSearch, typed, choose } = usePickerSearch(onChange);
  const { departments, usualRole, chosen, matching, canAdd } = useRoleOptions({
    venueId,
    roleId,
    staffMember,
    currentRole,
    departmentInView,
    onlyDepartment,
    typed,
  });
  const roleMutation = useAddRole(venueId, { onSuccess: (role) => choose(role.id) });
  const addRole = useOneAtATime(roleMutation.mutateAsync);

  function nameOf(role: StaffMemberRole) {
    return roleLabel(t, role, usualRole);
  }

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
    addRole,
    isAddingRole: roleMutation.isPending,
    nameOf,
    choose,
  };
}
