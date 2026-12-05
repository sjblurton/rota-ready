import {
  formatTime,
  isLocalDate,
  quarterHourTimes,
  untilCloseEndsAt,
  wallClockTimeSchema,
  zonedTimeToUtc,
  type shiftFormSchema,
  type StaffMemberRole,
} from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { EndTimeOptions } from '@/components/end-time-options';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { CloseOfShiftDepartment } from '@/features/rota/shift-department-close';
import { shiftRoleChoices } from '@/features/rota/shift-roles';
import { rolesQuery } from '@/features/staff-members/role-queries';

interface ShiftFieldsProps {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  currentRole?: StaffMemberRole;
}

const times = quarterHourTimes();

export function ShiftFields({ rotaRef, closeOfShiftDepartment, currentRole }: ShiftFieldsProps) {
  const { venueId, departmentId } = rotaRef;
  const { t } = useTranslation();
  const id = useId();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { register, formState, control } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;
  const staffMemberId = useWatch({ control, name: 'staffMemberId' });
  const chosenStaffMember = staffMembers.find((staffMember) => staffMember.id === staffMemberId);
  const theirRoles = chosenStaffMember ? shiftRoleChoices(chosenStaffMember, venueRoles, departmentId) : [];
  const isTheShiftsOwnPerson = staffMemberId === formState.defaultValues?.staffMemberId;
  const roles =
    currentRole && isTheShiftsOwnPerson && !theirRoles.some(({ id: roleId }) => roleId === currentRole.id)
      ? [...theirRoles, currentRole]
      : theirRoles;

  function nameOf(role: StaffMemberRole) {
    return role.id === chosenStaffMember?.usualRole.id
      ? t('staff.rolePicker.usual', { name: role.name })
      : role.name;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.roleId} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-role`}>{t('rota.shift.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          className="w-full"
          aria-invalid={!!errors.roleId}
          aria-describedby={`${id}-role-error`}
          {...register('roleId')}
        >
          {roles.map((role) => (
            <NativeSelectOption key={role.id} value={role.id}>
              {nameOf(role)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-role-error`} errors={[errors.roleId]} />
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
    </div>
  );
}

function ShiftEndField({ closeOfShiftDepartment }: { closeOfShiftDepartment: CloseOfShiftDepartment }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState, clearErrors } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const untilClose = useController({ control, name: 'untilClose' });
  const [date, startTime, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const error = formState.errors.untilClose;
  const startsAt =
    isLocalDate(date) && wallClockTimeSchema.safeParse(startTime).success
      ? zonedTimeToUtc(date, startTime, departmentClose.timeZone)
      : null;
  const closesAt = startsAt && untilCloseEndsAt(startsAt, departmentClose);

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors('root');
    clearErrors(['untilClose', 'endTime']);
    untilClose.field.onChange(checked === true);
  }

  return (
    <div className="flex flex-col gap-3">
      {untilClose.field.value ? (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
          {closesAt && !error && (
            <FieldDescription>
              {t('rota.shift.endsAtClose', {
                time: formatTime(closesAt, { timeZone: departmentClose.timeZone }),
                closeDownMinutes: departmentClose.closeDownMinutes,
              })}
            </FieldDescription>
          )}
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      ) : (
        <ShiftEndTimeField />
      )}
      <Field orientation="horizontal">
        <Checkbox
          id={id}
          checked={untilClose.field.value ?? false}
          onCheckedChange={onCheckedChange}
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
        />
        <FieldLabel htmlFor={id} className="font-normal">
          {t('rota.shift.untilClose')}
        </FieldLabel>
      </Field>
    </div>
  );
}

function ShiftStartField() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const error = formState.errors.startTime;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    if (getValues('endTime') === event.target.value) setValue('endTime', '');
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.startTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register('startTime', { onChange })}
      >
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        {times.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

function ShiftEndTimeField() {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    endTime.field.onChange(event);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.endTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...endTime.field}
        onChange={onChange}
      >
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        <EndTimeOptions startTime={startTime} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
