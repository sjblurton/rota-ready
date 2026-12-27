import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { SHOW_EVERYONE, type useAddRowForm } from '../use-add-row-form';

const layouts = {
  phone: { field: 'full', select: 'full-tall', staffMember: 'rota.staffMember' },
  computer: { field: 'hug', select: 'fit', staffMember: 'rota.addRow.label' },
} as const;

export function AddRowFields({ rowForm }: { rowForm: ReturnType<typeof useAddRowForm> }) {
  const { t } = useTranslation();
  const layout = layouts[usePhoneLayout() ? 'phone' : 'computer'];
  const { form, errors, staffMemberField, departmentRoles, inDepartment, elsewhere, showEveryone, asksForRole } =
    rowForm;

  return (
    <>
      <Field data-invalid={!!errors.staffMemberId} width={layout.field}>
        <FieldLabel htmlFor="add-row-staff-member">{t(layout.staffMember)}</FieldLabel>
        <NativeSelect
          id="add-row-staff-member"
          look={layout.select}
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
        <Field data-invalid={!!errors.roleId} width={layout.field}>
          <FieldLabel htmlFor="add-row-role">{t('rota.addRow.role')}</FieldLabel>
          <NativeSelect
            id="add-row-role"
            look={layout.select}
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
    </>
  );
}
