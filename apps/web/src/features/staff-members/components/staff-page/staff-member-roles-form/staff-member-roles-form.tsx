import type { StaffMember } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldLabel, FieldSet } from '@/shadcn/components/ui/field';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { RoleTickList } from '../role-tick-list/role-tick-list';
import { UsualRoleField } from '../usual-role-field/usual-role-field';
import { useStaffMemberRolesForm } from './use-staff-member-roles-form';
import { FieldLegend } from '@/components/field-legend/field-legend';

interface StaffMemberRolesFormProps {
  venueId: string;
  staffMember: StaffMember;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberRolesForm({ venueId, staffMember, layout, onDone }: StaffMemberRolesFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { form, roles, ticked, isTicked, tick, roleIdsRef, usualRole, saveRoles, isSaving, unsavedChangesRef } =
    useStaffMemberRolesForm({ venueId, staffMember, onDone });
  const { errors } = form.formState;

  return (
    <form
      ref={unsavedChangesRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit(saveRoles)(event)}
    >
      <StaffMemberFormBody layout={layout}>
        <FieldSet className="gap-3" data-invalid={!!errors.roleIds}>
          <FieldLegend variant="label" look="heading">
            {t('staff.roles.legend')}
          </FieldLegend>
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
        <UsualRoleField
          tickedRoles={ticked}
          usualRoleId={usualRole.value}
          onChoose={usualRole.onChange}
          error={errors.usualRoleId}
          offersNoChoice
        />
      </StaffMemberFormBody>
      <StaffMemberFormButtons
        layout={layout}
        submitLabel={t('staff.roles.submit')}
        isSaving={isSaving}
        onCancel={onDone}
      />
    </form>
  );
}
