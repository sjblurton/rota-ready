import { quarterHourTimes, startTimeToOpenAt, type shiftFormSchema } from '@rota-ready/shared';
import { useId, type ChangeEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useClearTakenTimes } from '@/features/rota/components/rota-page/rota-grid/use-clear-taken-times/use-clear-taken-times';
import { startTimeState, timeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { untilCloseEndsAt } from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';
import { startTimeChoices } from './start-time-choices/start-time-choices';

const times = quarterHourTimes();

type ShiftStartFieldProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  ignoredShiftId: string | undefined;
};

export function ShiftStartField({ rotaRef, closeOfShiftDepartment, ignoredShiftId }: ShiftStartFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { register, control, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const error = formState.errors.startTime;
  const [date, staffMemberId, roleId, untilClose] = useWatch({
    control,
    name: ['date', 'staffMemberId', 'roleId', 'untilClose'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const opensAt = startTimeToOpenAt(date, departmentClose);
  const choices = startTimeChoices(times, opensAt);
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  const clearTakenTimes = useClearTakenTimes({ rotaRef, ignoredShiftId, closeOfShiftDepartment });

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    if (getValues('endTime') === event.target.value) {
      setValue('endTime', '');
    }
    clearTakenTimes({ startTime: event.target.value });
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
        {choices.map((time) => {
          const closesAt = untilClose ? untilCloseEndsAt({ date, startTime: time }, departmentClose) : null;
          const state = day && time ? startTimeState(time, day, closesAt) : timeState.free;
          const label = time || t('rota.shift.chooseTime');
          return (
            <NativeSelectOption key={time || 'choose'} value={time} disabled={state === timeState.working}>
              {state === timeState.free
                ? label
                : t(state === timeState.working ? 'rota.shift.timeWorking' : 'rota.shift.timeUnavailable', { time })}
            </NativeSelectOption>
          );
        })}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
