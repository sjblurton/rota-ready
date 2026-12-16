import { type shiftFormSchema, type Role, type StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { shiftRoleOptions } from './shift-role-options/shift-role-options';

export const NEW_ROLE = 'new-role';

export function useShiftFields(rotaRef: RotaRef, currentRole: StaffMemberRole | undefined) {
  const { venueId, departmentId } = rotaRef;
  const { t } = useTranslation();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { formState, control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const role = useController({ control, name: 'roleId' });
  const [addingRole, setAddingRole] = useState(false);
  const staffMemberId = useWatch({ control, name: 'staffMemberId' });
  const chosenStaffMember = staffMembers.find((staffMember) => staffMember.id === staffMemberId);
  const { roles, rolesToGive, isOneOfTheirRoles, hasNoRoleHere } = shiftRoleOptions({
    chosenStaffMember,
    venueRoles,
    departmentId,
    currentRole,
    isTheShiftsOwnPerson: staffMemberId === formState.defaultValues?.staffMemberId,
  });
  const give = useAddRow(rotaRef);

  function nameOf(choice: StaffMemberRole) {
    return choice.id === chosenStaffMember?.usualRole.id
      ? t('staff.rolePicker.usual', { name: choice.name })
      : choice.name;
  }

  function onRoleChange(event: ChangeEvent<HTMLSelectElement>) {
    const roleToGive = rolesToGive.find(({ id: roleId }) => roleId === event.target.value);
    if (event.target.value === NEW_ROLE) setAddingRole(true);
    else if (roleToGive) giveRole(roleToGive);
    else role.field.onChange(event);
  }

  function giveRole(roleToGive: Role) {
    give.mutate(
      { staffMemberId, newRole: { id: roleToGive.id, name: roleToGive.name } },
      { onSuccess: () => role.field.onChange(roleToGive.id) },
    );
  }

  function onRoleAdded(roleId: string) {
    setAddingRole(false);
    role.field.onChange(roleId);
  }

  return {
    roleField: role.field,
    chosenStaffMember,
    roles,
    rolesToGive,
    isOneOfTheirRoles,
    hasNoRoleHere,
    isGivingRole: give.isPending,
    addingRole,
    cancelAddingRole: () => setAddingRole(false),
    nameOf,
    onRoleChange,
    onRoleAdded,
  };
}
