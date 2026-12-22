import { endTimeOptions, type shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { lengthLabel } from '@/components/end-time-options/end-time-options';
import { TimeBox } from '@/components/time-box/time-box';
import { Field, FieldDescription, FieldTitle } from '@/shadcn/components/ui/field';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { endTimeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type ShiftEndTimeFieldProps = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function ShiftEndTimeField({ rotaRef, ignoredShiftId }: ShiftEndTimeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  function markOf(time: string) {
    if (time === startTime) {
      return 'blocked';
    }
    const state = day ? endTimeState({ startTime, time, day }) : 'free';
    return state === 'working' ? 'overlaps' : state;
  }
  const chosen = endTimeOptions(startTime).find((option) => option.time === endTime.field.value);

  function onChange(time: string) {
    clearErrors('root');
    endTime.field.onChange(time);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
      <div className="flex items-center gap-3">
        <TimeBox
          name={t('rota.shift.endTime')}
          value={endTime.field.value}
          onChange={onChange}
          markOf={markOf}
          runsFrom={startTime || undefined}
          hourRef={endTime.field.ref}
          onBlur={endTime.field.onBlur}
          invalid={!!error}
          describedBy={chosen?.nextDay ? `${id}-error ${id}-next-day` : `${id}-error`}
        />
        {chosen?.nextDay && (
          <span id={`${id}-next-day`} className="text-sm font-medium text-primary">
            {t('rota.shift.nextDay')}
          </span>
        )}
      </div>
      {chosen?.lengthMinutes != null && (
        <FieldDescription>
          {t('rota.shift.shiftLength', { length: lengthLabel(t, chosen.lengthMinutes) })}
        </FieldDescription>
      )}
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
