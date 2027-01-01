import { useTranslation } from 'react-i18next';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/shadcn/components/ui/field';
import { lengthLabel } from '@/lib/length-label/length-label';
import { useShiftEndTimeField, type ShiftEndTimeArguments } from './use-shift-end-time-field';
import { UntilCloseEnd } from './until-close-end/until-close-end';

type ShiftEndTimeFieldProps = ShiftEndTimeArguments & {
  errorId: string;
  untilClose: { time: string | null; lengthMinutes: number | null; isInvalid: boolean } | null;
};

export function ShiftEndTimeField(props: ShiftEndTimeFieldProps) {
  const { rotaRef, ignoredShiftId, timeZone, errorId, untilClose } = props;
  const { t } = useTranslation();
  const { startTime, field, error, markOf, lengthMinutes } = useShiftEndTimeField({
    rotaRef,
    ignoredShiftId,
    timeZone,
  });

  const describe = (minutes: number) => t('rota.shift.shiftLength', { length: lengthLabel(t, minutes) });
  const isInvalid = untilClose ? untilClose.isInvalid : !!error;

  return (
    <Field data-invalid={isInvalid} width="pair">
      <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
      <div className="grid *:col-start-1 *:row-start-1">
        <div className={`flex flex-col gap-2 ${untilClose ? 'invisible' : ''}`}>
          <EndTimeBox
            label={t('rota.shift.endTime')}
            startTime={startTime}
            field={field}
            markOf={markOf}
            invalid={!!error}
            errorId={errorId}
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
    </Field>
  );
}
