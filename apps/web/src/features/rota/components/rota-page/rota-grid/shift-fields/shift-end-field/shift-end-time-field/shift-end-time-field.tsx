import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/shadcn/components/ui/field';
import { lengthLabel } from '@/lib/length-label/length-label';
import { useShiftEndTimeField, type ShiftEndTimeArguments } from './use-shift-end-time-field';

export function ShiftEndTimeField({ rotaRef, ignoredShiftId }: ShiftEndTimeArguments) {
  const { t } = useTranslation();
  const id = useId();
  const { startTime, field, error, markOf } = useShiftEndTimeField({ rotaRef, ignoredShiftId });

  return (
    <Field data-invalid={!!error} width="pair">
      <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
      <EndTimeBox
        label={t('rota.shift.endTime')}
        startTime={startTime}
        field={field}
        markOf={markOf}
        invalid={!!error}
        errorId={`${id}-error`}
        describeLength={(minutes) => t('rota.shift.shiftLength', { length: lengthLabel(t, minutes) })}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
