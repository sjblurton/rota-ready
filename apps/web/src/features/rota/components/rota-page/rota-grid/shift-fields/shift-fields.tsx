import { type Role, type shiftFormSchema, type StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { Textarea } from '@/shadcn/components/ui/textarea';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { NewShiftRoleDialog } from './new-shift-role-dialog/new-shift-role-dialog';
import { NoRoleHereDescription } from './no-role-here-description/no-role-here-description';
import { ShiftEndField } from './shift-end-field/shift-end-field';
import { ShiftNotices } from './shift-notices/shift-notices';
import { ShiftStartField } from './shift-start-field/shift-start-field';

interface ShiftFieldsProps {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  currentRole?: StaffMemberRole;
}

const NEW_ROLE = 'new-role';

export function ShiftFields({ rotaRef, closeOfShiftDepartment, currentRole }: ShiftFieldsProps) {
  const { venueId, departmentId } = rotaRef;
  const { t } = useTranslation();
  const id = useId();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { register, formState, control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;
  const role = useController({ control, name: 'roleId' });
  const [addingRole, setAddingRole] = useState(false);
  const staffMemberId = useWatch({ control, name: 'staffMemberId' });
  const chosenStaffMember = staffMembers.find((staffMember) => staffMember.id === staffMemberId);
  const theirRoles = chosenStaffMember ? shiftRoleChoices(chosenStaffMember, venueRoles, departmentId) : [];
  const isTheShiftsOwnPerson = staffMemberId === formState.defaultValues?.staffMemberId;
  const roles =
    currentRole && isTheShiftsOwnPerson && !theirRoles.some(({ id: roleId }) => roleId === currentRole.id)
      ? [...theirRoles, currentRole]
      : theirRoles;
  const isOneOfTheirRoles = (roleId: string | null | undefined) => roles.some((choice) => choice.id === roleId);
  const hasNoRoleHere = chosenStaffMember !== undefined && roles.length === 0;
  const rolesToGive = chosenStaffMember
    ? venueRoles.filter((venueRole) => venueRole.departmentId === departmentId && !isOneOfTheirRoles(venueRole.id))
    : [];
  const give = useAddRow(rotaRef);

  function nameOf(choice: StaffMemberRole) {
    return choice.id === chosenStaffMember?.usualRole.id
      ? t('staff.rolePicker.usual', { name: choice.name })
      : choice.name;
  }

  function onRoleChange(event: ChangeEvent<HTMLSelectElement>) {
    const roleToGive = rolesToGive.find(({ id: roleId }) => roleId === event.target.value);
    if (event.target.value === NEW_ROLE) setAddingRole(true);
    else if (roleToGive) giveRole(roleToGive);
    else role.field.onChange(event);
  }

  function giveRole(roleToGive: Role) {
    give.mutate(
      { staffMemberId, newRole: { id: roleToGive.id, name: roleToGive.name } },
      { onSuccess: () => role.field.onChange(roleToGive.id) },
    );
  }

  function onRoleAdded(roleId: string) {
    setAddingRole(false);
    role.field.onChange(roleId);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.roleId} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-role`}>{t('rota.shift.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          className="w-full"
          aria-invalid={!!errors.roleId}
          aria-describedby={hasNoRoleHere ? `${id}-role-description ${id}-role-error` : `${id}-role-error`}
          {...role.field}
          disabled={give.isPending}
          value={role.field.value ?? ''}
          onChange={onRoleChange}
        >
          {!isOneOfTheirRoles(role.field.value) && (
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
          {chosenStaffMember && <NativeSelectOption value={NEW_ROLE}>{t('rota.shift.newRole')}</NativeSelectOption>}
        </NativeSelect>
        {hasNoRoleHere && (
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
            onCancel={() => setAddingRole(false)}
          />
        )}
      </Field>
      <ShiftStartField />
      <ShiftEndField closeOfShiftDepartment={closeOfShiftDepartment} />
      <Field data-invalid={!!errors.notes} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-notes`}>{t('rota.shift.notes')}</FieldLabel>
        <Textarea
          id={`${id}-notes`}
          aria-invalid={!!errors.notes}
          aria-describedby={`${id}-notes-error`}
          {...register('notes')}
        />
        <FieldError id={`${id}-notes-error`} errors={[errors.notes]} />
      </Field>
      <ShiftNotices rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
    </div>
  );
}
