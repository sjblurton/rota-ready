import { newRotaRowSchema, rotaRowSchema, type StaffMember } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { NewStaffMemberRowDialog } from './new-staff-member-row-dialog/new-staff-member-row-dialog';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

const SHOW_EVERYONE = 'everyone';

const emptyRow = { staffMemberId: '', roleId: '' };

type AddRowValues = typeof emptyRow;

const withoutRoleResolver = zodResolver(rotaRowSchema.extend({ roleId: z.string() }));
const withRoleResolver = zodResolver(newRotaRowSchema.required({ roleId: true }));

interface AddRowFormProps {
  rotaRef: RotaRef;
}

export function AddRowForm({ rotaRef }: AddRowFormProps) {
  const { t } = useTranslation();
  const { staffMembers, staffMembersOnRota } = useRotaWeek(rotaRef);
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const [showEveryone, setShowEveryone] = useState(false);
  const departmentRoles = roles.filter(({ departmentId }) => departmentId === rotaRef.departmentId);
  const [onlyRole] = departmentRoles;
  const onRota = new Set(staffMembersOnRota.map(({ id }) => id));
  const notOnRota = staffMembers.filter(({ id }) => !onRota.has(id));
  const worksHere = ({ roles: theirRoles }: StaffMember) =>
    theirRoles.some((role) => departmentRoles.some(({ id }) => id === role.id));
  const inDepartment = notOnRota.filter(worksHere);
  const elsewhere = notOnRota.filter((staffMember) => !worksHere(staffMember));

  const asksForRoleFor = (staffMemberId: string) =>
    departmentRoles.length > 1 && elsewhere.some(({ id }) => id === staffMemberId);
  const resolver: Resolver<AddRowValues> = (values, context, options) =>
    (asksForRoleFor(values.staffMemberId) ? withRoleResolver : withoutRoleResolver)(values, context, options);
  const form = useForm<AddRowValues>({ resolver, defaultValues: emptyRow });
  const chosenId = useWatch({ control: form.control, name: 'staffMemberId' });
  const chosenFromElsewhere = elsewhere.find(({ id }) => id === chosenId);
  const asksForRole = asksForRoleFor(chosenId);
  const add = useAddRow(rotaRef, { onSuccess: () => form.reset(emptyRow, { keepFieldsRef: true }) });
  const { errors } = form.formState;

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

  return (
    <div className="flex flex-col gap-3">
      {onlyRole && notOnRota.length > 0 && (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="flex flex-wrap items-end gap-2">
            <Field data-invalid={!!errors.staffMemberId} className="w-auto">
              <FieldLabel htmlFor="add-row-staff-member">{t('rota.addRow.label')}</FieldLabel>
              <NativeSelect
                id="add-row-staff-member"
                aria-invalid={!!errors.staffMemberId}
                aria-describedby="add-row-staff-member-error"
                {...staffMemberField}
              >
                <NativeSelectOption value="">{t('rota.shift.chooseStaffMember')}</NativeSelectOption>
                {inDepartment.map((staffMember) => (
                  <NativeSelectOption key={staffMember.id} value={staffMember.id}>
                    {staffMember.name}
                  </NativeSelectOption>
                ))}
                {showEveryone && elsewhere.length > 0 && (
                  <NativeSelectOptGroup label={t('rota.addRow.elsewhere')}>
                    {elsewhere.map((staffMember) => (
                      <NativeSelectOption key={staffMember.id} value={staffMember.id}>
                        {t('rota.addRow.withUsualRole', { name: staffMember.name, role: staffMember.usualRole.name })}
                      </NativeSelectOption>
                    ))}
                  </NativeSelectOptGroup>
                )}
                {!showEveryone && elsewhere.length > 0 && (
                  <NativeSelectOption value={SHOW_EVERYONE}>{t('rota.addRow.showEveryone')}</NativeSelectOption>
                )}
              </NativeSelect>
              <FieldError id="add-row-staff-member-error" errors={[errors.staffMemberId]} />
            </Field>
            {asksForRole && (
              <Field data-invalid={!!errors.roleId} className="w-auto">
                <FieldLabel htmlFor="add-row-role">{t('rota.addRow.role')}</FieldLabel>
                <NativeSelect
                  id="add-row-role"
                  aria-invalid={!!errors.roleId}
                  aria-describedby="add-row-role-error"
                  {...form.register('roleId')}
                >
                  <NativeSelectOption value="">{t('rota.addRow.chooseRole')}</NativeSelectOption>
                  {departmentRoles.map((role) => (
                    <NativeSelectOption key={role.id} value={role.id}>
                      {role.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError id="add-row-role-error" errors={[errors.roleId]} />
              </Field>
            )}
            <Button type="submit" variant="outline" disabled={add.isPending}>
              {t('rota.addRow.submit')}
            </Button>
          </div>
          {chosenFromElsewhere && (
            <FieldDescription>
              {asksForRole
                ? t('rota.addRow.addsChosenRole', { name: chosenFromElsewhere.name })
                : t('rota.addRow.addsRole', { name: chosenFromElsewhere.name, role: onlyRole.name })}
            </FieldDescription>
          )}
        </form>
      )}
      <NewStaffMemberRowDialog rotaRef={rotaRef} />
    </div>
  );
}
