import { roleSchema, rotaRowSchema, type RenameRole, type Role } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  addRowToRota,
  refetchRotaAfterShiftsChange,
  rowsPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useShowRoleError, type RoleNameForm } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { addToRoles, rolesPath } from '@/features/staff-members/queries/role-queries/role-queries';
import { addRoleToStaffMember } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiPost, asFailureAfterEarlierRequest } from '@/lib/api/api';

type UseAddNewShiftRoleArguments = { form: RoleNameForm; onSuccess: (role: Role) => void };

export function useAddNewShiftRole(
  rotaRef: RotaRef,
  staffMemberId: string,
  { form, onSuccess }: UseAddNewShiftRoleArguments,
) {
  const queryClient = useQueryClient();
  const showError = useShowRoleError(form);
  const { venueId, departmentId } = rotaRef;
  const [createdRole, setCreatedRole] = useState<Role | null>(null);

  async function createRole(name: string) {
    const role = await apiPost(rolesPath(venueId), { name, departmentId }, roleSchema);
    addToRoles(queryClient, venueId, role);
    setCreatedRole(role);
    return role;
  }

  const add = useMutation({
    mutationFn: async ({ name }: RenameRole) => {
      const role = createdRole ?? (await createRole(name));
      await apiPost(rowsPath(rotaRef), { staffMemberId, roleId: role.id }, rotaRowSchema).catch((error: unknown) => {
        throw asFailureAfterEarlierRequest(error);
      });
      return role;
    },
    onSuccess: (role) => {
      addRowToRota(queryClient, rotaRef, staffMemberId);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      addRoleToStaffMember(queryClient, { venueId, staffMemberId, role: { id: role.id, name: role.name } });
      onSuccess(role);
    },
    onError: showError,
  });
  return { add, createdRole };
}
