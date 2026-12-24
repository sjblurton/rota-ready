import { staffMemberWithRolesSchema, type StaffMember } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm, type UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { useAddStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type NewStaffMemberInput = z.input<typeof staffMemberWithRolesSchema>;

const emptyStaffMember: NewStaffMemberInput = { name: '', email: '', phone: '', roleIds: [] };

type NewStaffMemberForm = UseFormReturn<NewStaffMemberInput, unknown, z.output<typeof staffMemberWithRolesSchema>>;

function useTickOrder({ control, getValues }: NewStaffMemberForm) {
  const { field } = useController({ control, name: 'roleIds' });

  function isTicked(roleId: string) {
    return field.value.includes(roleId);
  }

  function tick(roleId: string, isChecked: boolean) {
    const ticked = getValues('roleIds');
    if (!isChecked) {
      field.onChange(ticked.filter((tickedId) => tickedId !== roleId));
      return;
    }
    if (!ticked.includes(roleId)) {
      field.onChange([...ticked, roleId]);
    }
  }

  return { isTicked, tick, firstTickRef: field.ref };
}

export function usePhoneAddStaffMemberForm(venueId: string, { onAdded }: { onAdded: (added: StaffMember) => void }) {
  const form = useForm({ resolver: zodResolver(staffMemberWithRolesSchema), defaultValues: emptyStaffMember });
  const ticking = useTickOrder(form);
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);
  const add = useAddStaffMember(venueId, { form, onSuccess: onAdded });

  return {
    form,
    ...ticking,
    rolesError: form.formState.errors.roleIds,
    unsavedChangesRef,
    isAdding: add.isPending,
    submit: form.handleSubmit((newStaffMember) => add.mutate(newStaffMember)),
    focusTicks: () => form.setFocus('roleIds'),
  };
}
