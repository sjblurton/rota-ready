import type { Shift } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { PhoneShiftButton } from '@/features/rota/components/phone-shift-button/phone-shift-button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';
import { shiftButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import { ShiftWarningDescriptions } from '@/features/rota/components/rota-page/rota-grid/shift-warning-descriptions/shift-warning-descriptions';

type PhoneShiftCardProps = ComponentProps<'button'> & {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
};

export function PhoneShiftCard({ rotaRef, shift, times, ...buttonProps }: PhoneShiftCardProps) {
  const { t } = useTranslation();
  const warnings = useShiftWarnings(rotaRef, shift);
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: warnings.sentences.length > 0 });
  const summary = useShiftSummary({ rotaRef, shift, times });
  return (
    <>
      <PhoneShiftButton
        shift={shift}
        label={t('rota.editShift.label', summary)}
        marks={marks}
        id={shiftButtonId(shift.id)}
        aria-describedby={warnings.describedBy}
        {...buttonProps}
      />
      <ShiftWarningDescriptions sentences={warnings.sentences} />
    </>
  );
}
