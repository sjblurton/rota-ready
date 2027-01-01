import { formatTime, type shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field } from '@/components/field/field';
import { FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  isStartAfterClose,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import {
  useIsAddingSeveralDays,
  usePickedDates,
} from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ShiftEndTimeField } from './shift-end-time-field/shift-end-time-field';
import { untilCloseLengthMinutes } from './shift-length/shift-length';

type ShiftEndFieldProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  ignoredShiftId: string | undefined;
};

export function ShiftEndField({ rotaRef, closeOfShiftDepartment, ignoredShiftId }: ShiftEndFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const untilClose = useController({ control, name: 'untilClose' });
  const [date, startTime, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const error = formState.errors.untilClose;
  const closesAt = untilCloseEndsAt({ date, startTime }, departmentClose);
  const lengthMinutes = untilCloseLengthMinutes({ date, startTime }, departmentClose);
  const isSeveralDays = useIsAddingSeveralDays();
  const isAfterClose = usePickedDates(date).every((picked) =>
    isStartAfterClose({ date: picked, startTime }, departmentClose),
  );
  const isDisabled = isAfterClose && !untilClose.field.value;

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors('root');
    clearErrors(['untilClose', 'endTime']);
    untilClose.field.onChange(checked === true);
  }

  const closeTime = closesAt && formatTime(closesAt, { timeZone: departmentClose.timeZone });
  const closeSentence = isSeveralDays
    ? t('rota.addDays.endsAtEachClose')
    : closeTime && t('rota.shift.endsAtClose', { time: closeTime, closeDownMinutes: departmentClose.closeDownMinutes });

  return (
    <>
      <ShiftEndTimeField
        rotaRef={rotaRef}
        ignoredShiftId={ignoredShiftId}
        timeZone={departmentClose.timeZone}
        untilClose={
          untilClose.field.value
            ? {
                time: isSeveralDays ? null : closeTime,
                lengthMinutes: isSeveralDays ? null : lengthMinutes,
                error,
              }
            : null
        }
      />
      <div className="flex w-full flex-col gap-2">
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            className="max-lg:size-6 max-lg:[&_span>svg]:size-4.5"
            checked={untilClose.field.value ?? false}
            onCheckedChange={onCheckedChange}
            disabled={isDisabled}
            aria-invalid={!!error}
            aria-describedby={isDisabled ? `${id}-after-close` : `${id}-error`}
          />
          <FieldLabel htmlFor={id} className="flex-none! font-normal">
            {t('rota.shift.untilClose')}
          </FieldLabel>
          {isDisabled && (
            <FieldDescription id={`${id}-after-close`}>{t('rota.shift.untilCloseStartsAfterClose')}</FieldDescription>
          )}
        </Field>
        {untilClose.field.value && !error && closeSentence && <FieldDescription>{closeSentence}</FieldDescription>}
      </div>
    </>
  );
}
