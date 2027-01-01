import type { shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/shadcn/components/ui/field';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { startTimeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import {
  isStartAfterClose,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import { useClearTakenTimes } from '@/features/rota/components/rota-page/rota-grid/use-clear-taken-times/use-clear-taken-times';
import {
  useIsAddingSeveralDays,
  usePickedDates,
} from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type ShiftStartFieldProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  ignoredShiftId: string | undefined;
};

export function ShiftStartField({ rotaRef, closeOfShiftDepartment, ignoredShiftId }: ShiftStartFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors, getValues, setValue } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useController({ control, name: 'startTime' });
  const error = startTime.fieldState.error;
  const [date, staffMemberId, roleId, untilClose] = useWatch({
    control,
    name: ['date', 'staffMemberId', 'roleId', 'untilClose'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  const isSeveralDays = useIsAddingSeveralDays();
  const pickedDates = usePickedDates(date);
  const clearTakenTimes = useClearTakenTimes({ rotaRef, ignoredShiftId, closeOfShiftDepartment });
  const markedAs =
    day && !isSeveralDays
      ? (time: string) =>
          startTimeState(time, day, untilClose ? untilCloseEndsAt({ date, startTime: time }, departmentClose) : null)
      : undefined;

  function onChange(time: string) {
    clearErrors('root');
    startTime.field.onChange(time);
    if (getValues('endTime') === time) {
      setValue('endTime', '', { shouldDirty: true });
    }
    const isAfterEveryClose = pickedDates.every((picked) =>
      isStartAfterClose({ date: picked, startTime: time }, departmentClose),
    );
    if (untilClose && isAfterEveryClose) {
      setValue('untilClose', false, { shouldDirty: true });
    }
    void clearTakenTimes();
  }

  return (
    <Field data-invalid={!!error} width="pair">
      <FieldTitle>{t('rota.shift.startTime')}</FieldTitle>
      <TimeBox
        label={t('rota.shift.startTime')}
        field={{ ...startTime.field, onChange }}
        markOf={markedAs}
        invalid={!!error}
        describedBy={`${id}-error`}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
