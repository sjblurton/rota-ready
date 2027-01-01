import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { type shiftFormSchema, type StaffMemberRole } from '@rota-ready/shared';
import { useId, type ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { Textarea } from '@/components/textarea/textarea';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { NewShiftRoleDialog } from './new-shift-role-dialog/new-shift-role-dialog';
import { NoRoleHereDescription } from './no-role-here-description/no-role-here-description';
import { ShiftEndField } from './shift-end-field/shift-end-field';
import { ShiftStartField } from './shift-start-field/shift-start-field';
import { NEW_ROLE, useShiftFields } from './use-shift-fields';

interface ShiftFieldsProps {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  currentRole?: StaffMemberRole;
  ignoredShiftId?: string;
  children?: ReactNode;
  notices: ReactNode;
}

export function ShiftFields({
  rotaRef,
  closeOfShiftDepartment,
  currentRole,
  ignoredShiftId,
  children,
  notices,
}: ShiftFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { register, formState } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;
  const {
    roleField,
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
  } = useShiftFields(rotaRef, currentRole);

  return (
    <div className="flex flex-col gap-4">
      <Field data-invalid={!!errors.roleId}>
        <FieldLabel htmlFor={`${id}-role`}>{t('rota.shift.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          look="full"
          aria-invalid={!!errors.roleId}
          aria-describedby={hasNoRoleHere ? `${id}-role-description ${id}-role-error` : `${id}-role-error`}
          {...roleField}
          disabled={isGivingRole}
          value={roleField.value ?? ''}
          onChange={onRoleChange}
        >
          {!isOneOfTheirRoles(roleField.value) && (
            <NativeSelectOption value="">{t('staff.rolePicker.placeholder')}</NativeSelectOption>
          )}
          {roles.map((choice) => (
            <NativeSelectOption key={choice.id} value={choice.id}>
              {nameOf(choice)}
            </NativeSelectOption>
          ))}
          {chosenStaffMember && rolesToGive.length > 0 && (
            <NativeSelectOptGroup label={t('rota.shift.giveRole', { name: chosenStaffMember.name })}>
              {rolesToGive.map((roleToGive) => (
                <NativeSelectOption key={roleToGive.id} value={roleToGive.id}>
                  {roleToGive.name}
                </NativeSelectOption>
              ))}
            </NativeSelectOptGroup>
          )}
          {chosenStaffMember && !isManager && (
            <NativeSelectOption value={NEW_ROLE}>{t('rota.shift.newRole')}</NativeSelectOption>
          )}
        </NativeSelect>
        {chosenStaffMember && hasNoRoleHere && (
          <NoRoleHereDescription
            id={`${id}-role-description`}
            rotaRef={rotaRef}
            staffMemberName={chosenStaffMember.name}
            canChooseOne={rolesToGive.length > 0}
          />
        )}
        <FieldError id={`${id}-role-error`} errors={[errors.roleId]} />
        {addingRole && chosenStaffMember && (
          <NewShiftRoleDialog
            rotaRef={rotaRef}
            staffMember={chosenStaffMember}
            onAdded={onRoleAdded}
            onCancel={cancelAddingRole}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-4">
        <ShiftStartField
          rotaRef={rotaRef}
          closeOfShiftDepartment={closeOfShiftDepartment}
          ignoredShiftId={ignoredShiftId}
        />
        <ShiftEndField
          rotaRef={rotaRef}
          closeOfShiftDepartment={closeOfShiftDepartment}
          ignoredShiftId={ignoredShiftId}
        />
      </div>
      {children}
      <Field data-invalid={!!errors.notes}>
        <FieldLabel htmlFor={`${id}-notes`}>{t('rota.shift.notes')}</FieldLabel>
        <Textarea
          look="shift-notes"
          id={`${id}-notes`}
          aria-invalid={!!errors.notes}
          aria-describedby={`${id}-notes-error`}
          {...register('notes')}
        />
        <FieldError id={`${id}-notes-error`} errors={[errors.notes]} />
      </Field>
      {notices}
    </div>
  );
}
