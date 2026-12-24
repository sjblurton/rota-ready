import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { NewStaffMemberRowDialog } from './new-staff-member-row-dialog/new-staff-member-row-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { SHOW_EVERYONE, useAddRowForm } from './use-add-row-form';

interface AddRowFormProps {
  rotaRef: RotaRef;
  onAdded?: (() => void) | undefined;
}

export function AddRowForm({ rotaRef, onAdded }: AddRowFormProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const {
    form,
    errors,
    staffMemberField,
    onSubmit,
    isPending,
    departmentRoles,
    onlyRole,
    notOnRota,
    inDepartment,
    elsewhere,
    showEveryone,
    chosenFromElsewhere,
    asksForRole,
  } = useAddRowForm(rotaRef, onAdded);

  return (
    <div className="flex flex-col gap-3">
      {onlyRole && notOnRota.length > 0 && (
        <form noValidate className="flex flex-col gap-3" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
          <div className="flex flex-wrap items-end gap-2">
            <Field data-invalid={!!errors.staffMemberId} className="w-auto">
              <FieldLabel htmlFor="add-row-staff-member">
                {t(isPhone ? 'rota.staffMember' : 'rota.addRow.label')}
              </FieldLabel>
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
            <Button type="submit" variant="outline" disabled={isPending}>
              {t(isPhone ? 'rota.phone.addToRota' : 'rota.addRow.submit')}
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
      <NewStaffMemberRowDialog rotaRef={rotaRef} onAdded={onAdded} />
    </div>
  );
}
