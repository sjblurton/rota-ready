import { rotaRowSchema, type RotaRow } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAddRow } from '@/features/rota/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';

interface AddRowFormProps {
  rotaRef: RotaRef;
}

export function AddRowForm({ rotaRef }: AddRowFormProps) {
  const { t } = useTranslation();
  const { staffMembers, staffMembersOnRota } = useRotaWeek(rotaRef);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const form = useForm({ resolver: zodResolver(rotaRowSchema), defaultValues: { staffMemberId: '' } });
  const add = useAddRow(rotaRef, { onSuccess: () => form.setValue('staffMemberId', '') });
  const error = form.formState.errors.staffMemberId;

  const departmentRoleIds = new Set(
    roles.filter(({ departmentId }) => departmentId === rotaRef.departmentId).map(({ id }) => id),
  );
  const onRota = new Set(staffMembersOnRota.map(({ id }) => id));
  const addable = staffMembers.filter(
    ({ id, roles: theirRoles }) => !onRota.has(id) && theirRoles.some((role) => departmentRoleIds.has(role.id)),
  );

  if (addable.length === 0) return null;

  function onSubmit(row: RotaRow) {
    add.mutate(row);
  }

  return (
    <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={!!error} className="w-auto">
        <FieldLabel htmlFor="add-row-staff-member">{t('rota.addRow.label')}</FieldLabel>
        <NativeSelect
          id="add-row-staff-member"
          aria-invalid={!!error}
          aria-describedby="add-row-staff-member-error"
          {...form.register('staffMemberId')}
        >
          <NativeSelectOption value="">{t('rota.shift.chooseStaffMember')}</NativeSelectOption>
          {addable.map((staffMember) => (
            <NativeSelectOption key={staffMember.id} value={staffMember.id}>
              {staffMember.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id="add-row-staff-member-error" errors={[error]} />
      </Field>
      <Button type="submit" variant="outline" disabled={add.isPending}>
        {t('rota.addRow.submit')}
      </Button>
    </form>
  );
}
