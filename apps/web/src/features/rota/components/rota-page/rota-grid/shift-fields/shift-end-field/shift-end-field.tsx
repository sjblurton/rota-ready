import { formatTime, type shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldLabel, FieldTitle } from '@/shadcn/components/ui/field';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ShiftEndTimeField } from './shift-end-time-field/shift-end-time-field';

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
  const isStartAfterClose = shiftStartsAt({ date, startTime }, departmentClose.timeZone) !== null && closesAt === null;
  const isDisabled = isStartAfterClose && !untilClose.field.value;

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
        <ShiftEndTimeField rotaRef={rotaRef} ignoredShiftId={ignoredShiftId} />
      )}
      <Field orientation="horizontal">
        <Checkbox
          id={id}
          checked={untilClose.field.value ?? false}
          onCheckedChange={onCheckedChange}
          disabled={isDisabled}
          aria-invalid={!!error}
          aria-describedby={isDisabled ? `${id}-after-close` : `${id}-error`}
        />
        <FieldLabel htmlFor={id} className="font-normal">
          {t('rota.shift.untilClose')}
        </FieldLabel>
        {isDisabled && (
          <FieldDescription id={`${id}-after-close`}>{t('rota.shift.untilCloseStartsAfterClose')}</FieldDescription>
        )}
      </Field>
    </div>
  );
}
