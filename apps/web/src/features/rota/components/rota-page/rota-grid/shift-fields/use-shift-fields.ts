import { type shiftFormSchema, type Role, type StaffMemberRole } from '@rota-ready/shared';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { roleLabel } from '@/features/staff-members/utils/role-label/role-label';
import { shiftRoleOptions } from '@/features/rota/components/rota-page/rota-grid/shift-role-options/shift-role-options';

export const NEW_ROLE = 'new-role';

type ShiftFormInput = z.input<ReturnType<typeof shiftFormSchema>>;

function useRoleChoices(rotaRef: RotaRef, currentRole: StaffMemberRole | undefined) {
  const { venueId, departmentId } = rotaRef;
  const { knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { formState, control } = useFormContext<ShiftFormInput>();
  const staffMemberId = useWatch({ control, name: 'staffMemberId' });
  const chosenStaffMember = staffMembers.find((staffMember) => staffMember.id === staffMemberId);
  const options = shiftRoleOptions({
    chosenStaffMember,
    venueRoles,
    departmentId,
    currentRole,
    isTheShiftsOwnPerson: staffMemberId === formState.defaultValues?.staffMemberId,
  });
  return { staffMemberId, chosenStaffMember, ...options };
}

function useGiveRole(rotaRef: RotaRef, staffMemberId: string, onGiven: (roleId: string) => void) {
  const give = useAddRow(rotaRef);

  function giveRole(roleToGive: Role) {
    give.mutate(
      { staffMemberId, newRole: { id: roleToGive.id, name: roleToGive.name } },
      { onSuccess: () => onGiven(roleToGive.id) },
    );
  }

  return { giveRole, isGivingRole: give.isPending };
}

function useNewRoleDialog(onChosen: (roleId: string) => void) {
  const [addingRole, setAddingRole] = useState(false);

  function onRoleAdded(roleId: string) {
    setAddingRole(false);
    onChosen(roleId);
  }

  return {
    addingRole,
    openNewRoleDialog: () => setAddingRole(true),
    cancelAddingRole: () => setAddingRole(false),
    onRoleAdded,
  };
}

export function useShiftFields(rotaRef: RotaRef, currentRole: StaffMemberRole | undefined) {
  const { t } = useTranslation();
  const { control } = useFormContext<ShiftFormInput>();
  const role = useController({ control, name: 'roleId' });
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { staffMemberId, chosenStaffMember, roles, rolesToGive, isOneOfTheirRoles, hasNoRoleHere } = useRoleChoices(
    rotaRef,
    currentRole,
  );
  const { giveRole, isGivingRole } = useGiveRole(rotaRef, staffMemberId, role.field.onChange);
  const { addingRole, openNewRoleDialog, cancelAddingRole, onRoleAdded } = useNewRoleDialog(role.field.onChange);

  function nameOf(choice: StaffMemberRole) {
    return roleLabel(t, choice, chosenStaffMember?.usualRole);
  }

  function onRoleChange(event: ChangeEvent<HTMLSelectElement>) {
    const roleToGive = rolesToGive.find(({ id: roleId }) => roleId === event.target.value);
    if (event.target.value === NEW_ROLE) {
      openNewRoleDialog();
      return;
    }
    if (roleToGive) {
      giveRole(roleToGive);
      return;
    }
    role.field.onChange(event);
  }

  return {
    roleField: role.field,
    chosenStaffMember,
    roles,
    rolesToGive,
    isOneOfTheirRoles,
    hasNoRoleHere,
    isGivingRole,
    addingRole,
    cancelAddingRole,
    nameOf,
    onRoleChange,
    onRoleAdded,
    offersNewRole: !isManager,
  };
}
