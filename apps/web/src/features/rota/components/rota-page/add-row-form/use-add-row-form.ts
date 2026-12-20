import { newRotaRowSchema, rotaRowSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersByDepartment } from './staff-members-by-department';

export const SHOW_EVERYONE = 'everyone';

const emptyRow = { staffMemberId: '', roleId: '' };

type AddRowValues = typeof emptyRow;

const withoutRoleResolver = zodResolver(rotaRowSchema.extend({ roleId: z.string() }));
const withRoleResolver = zodResolver(newRotaRowSchema.required({ roleId: true }));

export function useAddRowForm(rotaRef: RotaRef, onAdded?: () => void) {
  const { staffMembers, staffMembersOnRota } = useRotaWeek(rotaRef);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const [showEveryone, setShowEveryone] = useState(false);
  const departmentRoles = roles.filter(({ departmentId }) => departmentId === rotaRef.departmentId);
  const [onlyRole] = departmentRoles;
  const { notOnRota, inDepartment, elsewhere } = staffMembersByDepartment({
    staffMembers,
    staffMembersOnRotaIds: staffMembersOnRota.map(({ id }) => id),
    departmentRoleIds: departmentRoles.map(({ id }) => id),
  });

  const doesAskForRoleFor = (staffMemberId: string) =>
    departmentRoles.length > 1 && elsewhere.some(({ id }) => id === staffMemberId);
  const resolver: Resolver<AddRowValues> = (values, context, options) =>
    (doesAskForRoleFor(values.staffMemberId) ? withRoleResolver : withoutRoleResolver)(values, context, options);
  const form = useForm<AddRowValues>({ resolver, defaultValues: emptyRow });
  const chosenId = useWatch({ control: form.control, name: 'staffMemberId' });
  const chosenFromElsewhere = elsewhere.find(({ id }) => id === chosenId);
  const doesAskForRole = doesAskForRoleFor(chosenId);
  const add = useAddRow(rotaRef, {
    onSuccess: () => {
      form.reset(emptyRow, { keepFieldsRef: true });
      onAdded?.();
    },
  });

  const staffMemberField = form.register('staffMemberId', {
    onChange: (event: { target: { value: string } }) => {
      if (event.target.value === SHOW_EVERYONE) {
        setShowEveryone(true);
        form.setValue('staffMemberId', '');
      }
      form.setValue('roleId', '');
    },
  });

  function onSubmit({ staffMemberId, roleId }: AddRowValues) {
    const newRole = chosenFromElsewhere && departmentRoles.find(({ id }) => id === (roleId || onlyRole?.id));
    add.mutate({ staffMemberId, ...(newRole && { newRole: { id: newRole.id, name: newRole.name } }) });
  }

  return {
    form,
    errors: form.formState.errors,
    staffMemberField,
    onSubmit,
    isPending: add.isPending,
    departmentRoles,
    onlyRole,
    notOnRota,
    inDepartment,
    elsewhere,
    showEveryone,
    chosenFromElsewhere,
    asksForRole: doesAskForRole,
  };
}
