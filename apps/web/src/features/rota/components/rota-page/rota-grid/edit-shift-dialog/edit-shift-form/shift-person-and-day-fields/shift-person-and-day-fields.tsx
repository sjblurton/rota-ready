import { formatLocalDate, weekDays, type shiftFormSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type ChangeEvent } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useClearTakenTimes } from '@/features/rota/components/rota-page/rota-grid/use-clear-taken-times/use-clear-taken-times';
import { roleAfterStaffMemberChange } from './role-after-staff-member-change';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

type ShiftPersonAndDayFieldsProps = {
  rotaRef: RotaRef;
  ignoredShiftId: string;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

export function ShiftPersonAndDayFields({
  rotaRef,
  ignoredShiftId,
  closeOfShiftDepartment,
}: ShiftPersonAndDayFieldsProps) {
  const { t } = useTranslation();
  const { staffMembers } = useRotaWeek(rotaRef);
  const id = useId();
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const { register, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;
  const clearTakenTimes = useClearTakenTimes({ rotaRef, ignoredShiftId, closeOfShiftDepartment });

  function clearFormError() {
    clearErrors('root');
  }

  function onStaffMemberChange(event: ChangeEvent<HTMLSelectElement>) {
    clearFormError();
    const chosen = staffMembers.find((staffMember) => staffMember.id === event.target.value);
    const roleId = roleAfterStaffMemberChange({
      chosen,
      venueRoles,
      departmentId: rotaRef.departmentId,
      currentRoleId: getValues('roleId'),
    });
    if (roleId !== null) {
      setValue('roleId', roleId);
    }
    void clearTakenTimes({ staffMemberId: event.target.value });
  }

  function onDayChange(event: ChangeEvent<HTMLSelectElement>) {
    clearFormError();
    void clearTakenTimes({ date: event.target.value });
  }

  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-4">
      <Field data-invalid={!!errors.staffMemberId} width="pair">
        <FieldLabel htmlFor={`${id}-staffMember`}>{t('rota.staffMember')}</FieldLabel>
        <NativeSelect
          id={`${id}-staffMember`}
          look="full-fits-chosen"
          aria-invalid={!!errors.staffMemberId}
          aria-describedby={`${id}-staffMember-error`}
          {...register('staffMemberId', { onChange: onStaffMemberChange })}
        >
          <NativeSelectOption value="">{t('rota.shift.chooseStaffMember')}</NativeSelectOption>
          {staffMembers.map((staffMember) => (
            <NativeSelectOption key={staffMember.id} value={staffMember.id}>
              {staffMember.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-staffMember-error`} errors={[errors.staffMemberId]} />
      </Field>
      <Field data-invalid={!!errors.date} width="pair">
        <FieldLabel htmlFor={`${id}-date`}>{t('rota.shift.day')}</FieldLabel>
        <NativeSelect
          id={`${id}-date`}
          look="full-fits-chosen"
          aria-invalid={!!errors.date}
          aria-describedby={`${id}-date-error`}
          {...register('date', { onChange: onDayChange })}
        >
          {weekDays(rotaRef.weekStart).map((day) => (
            <NativeSelectOption key={day} value={day}>
              {formatLocalDate(day)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-date-error`} errors={[errors.date]} />
      </Field>
    </div>
  );
}
