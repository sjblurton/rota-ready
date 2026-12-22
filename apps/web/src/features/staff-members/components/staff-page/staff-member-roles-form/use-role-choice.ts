import { staffMemberRolesSchema, type Role, type StaffMember, type StaffMemberRoles } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useController, useForm, type UseFormReturn } from 'react-hook-form';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

function activeRoleIds(staffMember: StaffMember, activeRoles: Role[]) {
  return staffMember.roles.map((role) => role.id).filter((roleId) => activeRoles.some(({ id }) => id === roleId));
}

function usualRoleAfterTicking(roleIds: string[], usualRoleId: string) {
  if (roleIds.length === 1) {
    return roleIds[0];
  }
  return roleIds.includes(usualRoleId) ? usualRoleId : '';
}

function useRolesForm(venueId: string, staffMember: StaffMember) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const form = useForm<StaffMemberRoles>({
    resolver: zodResolver(staffMemberRolesSchema),
    defaultValues: { roleIds: activeRoleIds(staffMember, roles), usualRoleId: staffMember.usualRole.id },
  });
  return { form, roles };
}

function useTicking(form: UseFormReturn<StaffMemberRoles>) {
  const roleIds = useController({ control: form.control, name: 'roleIds' });
  const usualRole = useController({ control: form.control, name: 'usualRoleId' });

  function isTicked(roleId: string) {
    return roleIds.field.value.includes(roleId);
  }

  function tick(roleId: string, isChecked: boolean) {
    const next = isChecked
      ? [...roleIds.field.value, roleId]
      : roleIds.field.value.filter((tickedId) => tickedId !== roleId);
    roleIds.field.onChange(next);
    usualRole.field.onChange(usualRoleAfterTicking(next, usualRole.field.value));
  }

  return { isTicked, tick, roleIdsRef: roleIds.field.ref, usualRole: usualRole.field };
}

export function useRoleChoice(venueId: string, staffMember: StaffMember) {
  const { form, roles } = useRolesForm(venueId, staffMember);
  const { isTicked, tick, roleIdsRef, usualRole } = useTicking(form);
  return { form, roles, ticked: roles.filter((role) => isTicked(role.id)), isTicked, tick, roleIdsRef, usualRole };
}
