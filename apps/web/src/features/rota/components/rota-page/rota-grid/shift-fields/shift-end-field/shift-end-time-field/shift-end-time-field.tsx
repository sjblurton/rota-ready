import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/shadcn/components/ui/field';
import { lengthLabel } from '@/lib/length-label/length-label';
import { useShiftEndTimeField, type ShiftEndTimeArguments } from './use-shift-end-time-field';
import { UntilCloseEnd } from './until-close-end/until-close-end';

type ShiftEndTimeFieldProps = ShiftEndTimeArguments & {
  untilClose: { time: string | null; lengthMinutes: number | null; error: { message?: string } | undefined } | null;
};

export function ShiftEndTimeField({ rotaRef, ignoredShiftId, timeZone, untilClose }: ShiftEndTimeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { startTime, field, error, markOf, lengthMinutes } = useShiftEndTimeField({
    rotaRef,
    ignoredShiftId,
    timeZone,
  });

  const describe = (minutes: number) => t('rota.shift.shiftLength', { length: lengthLabel(t, minutes) });
  const shownError = untilClose ? untilClose.error : error;

  return (
    <Field data-invalid={!!shownError} width="pair">
      <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
      <div className="grid *:col-start-1 *:row-start-1">
        <div className={`flex flex-col gap-2 ${untilClose ? 'invisible' : ''}`}>
          <EndTimeBox
            label={t('rota.shift.endTime')}
            startTime={startTime}
            field={field}
            markOf={markOf}
            invalid={!!error}
            errorId={`${id}-error`}
            describeLength={(clockMinutes) => describe(lengthMinutes ?? clockMinutes)}
            keepsLengthLine
          />
        </div>
        {untilClose && (
          <UntilCloseEnd
            time={untilClose.time}
            length={untilClose.lengthMinutes === null ? null : describe(untilClose.lengthMinutes)}
          />
        )}
      </div>
      <FieldError id={`${id}-error`} errors={[shownError]} />
    </Field>
  );
}
