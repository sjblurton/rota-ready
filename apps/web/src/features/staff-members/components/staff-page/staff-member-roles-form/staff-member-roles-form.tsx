import type { StaffMember } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useSetStaffMemberRoles } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { RoleTickList } from '../role-tick-list/role-tick-list';
import { useRoleChoice } from './use-role-choice';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

interface StaffMemberRolesFormProps {
  venueId: string;
  staffMember: StaffMember;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberRolesForm({ venueId, staffMember, layout, onDone }: StaffMemberRolesFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { form, roles, ticked, isTicked, tick, roleIdsRef, usualRole } = useRoleChoice(venueId, staffMember);
  const { errors } = form.formState;
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);
  const rolesMutation = useSetStaffMemberRoles({ venueId, staffMemberId: staffMember.id }, { onSuccess: onDone });

  useFocusOnMount(form.setFocus, 'roleIds');

  return (
    <form
      ref={unsavedChangesRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit((chosen) => rolesMutation.mutate(chosen))(event)}
    >
      <StaffMemberFormBody layout={layout}>
        <FieldSet className="gap-3" data-invalid={!!errors.roleIds}>
          <FieldLegend variant="label">{t('staff.roles.legend')}</FieldLegend>
          <FieldDescription id={`${id}-roles-cover`}>{t('staff.roles.cover')}</FieldDescription>
          {layout === 'dialog' ? (
            <RoleTickList
              venueId={venueId}
              isTicked={isTicked}
              onTick={tick}
              invalid={!!errors.roleIds}
              describedBy={`${id}-roles-cover ${id}-roles-error`}
              firstTickRef={roleIdsRef}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {roles.map((role, index) => (
                <Field key={role.id} orientation="horizontal">
                  <Checkbox
                    id={`${id}-${role.id}`}
                    ref={index === 0 ? roleIdsRef : undefined}
                    checked={isTicked(role.id)}
                    aria-invalid={!!errors.roleIds}
                    aria-describedby={`${id}-roles-cover ${id}-roles-error`}
                    onCheckedChange={(checked) => tick(role.id, checked === true)}
                  />
                  <FieldLabel htmlFor={`${id}-${role.id}`} className="font-normal">
                    {role.name}
                  </FieldLabel>
                </Field>
              ))}
            </div>
          )}
          <FieldError id={`${id}-roles-error`} errors={[errors.roleIds]} />
        </FieldSet>
        <Field data-invalid={!!errors.usualRoleId} className="sm:max-w-xs">
          <FieldLabel htmlFor={`${id}-usual`}>{t('staff.roles.usualRole')}</FieldLabel>
          <NativeSelect
            id={`${id}-usual`}
            look="full"
            aria-invalid={!!errors.usualRoleId}
            aria-describedby={`${id}-usual-error`}
            name={usualRole.name}
            value={usualRole.value}
            onChange={usualRole.onChange}
            onBlur={usualRole.onBlur}
          >
            <NativeSelectOption value="">{t('staff.roles.chooseUsualRole')}</NativeSelectOption>
            {ticked.map((role) => (
              <NativeSelectOption key={role.id} value={role.id}>
                {role.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-usual-error`} errors={[errors.usualRoleId]} />
        </Field>
      </StaffMemberFormBody>
      <StaffMemberFormButtons
        layout={layout}
        submitLabel={t('staff.roles.submit')}
        isSaving={rolesMutation.isPending}
        onCancel={onDone}
      />
    </form>
  );
}
