import {
  formatTime,
  isLocalDate,
  untilCloseEndIn,
  wallClockTimeSchema,
  zonedTimeToUtc,
  type shiftFormSchema,
} from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from '@/shadcn/components/ui/field';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { ShiftEndTimeField } from './shift-end-time-field/shift-end-time-field';

export function ShiftEndField({ closeOfShiftDepartment }: { closeOfShiftDepartment: CloseOfShiftDepartment }) {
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
  const startsAt =
    isLocalDate(date) && wallClockTimeSchema.safeParse(startTime).success
      ? zonedTimeToUtc(date, startTime, departmentClose.timeZone)
      : null;
  const closesAt = startsAt && untilCloseEndIn(startsAt, departmentClose);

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
