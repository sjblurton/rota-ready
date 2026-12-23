import type { Shift } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { shiftButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { ShiftWarningDescriptions } from '@/features/rota/components/rota-page/rota-grid/shift-warning-descriptions/shift-warning-descriptions';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type ComputerShiftButtonProps = ComponentProps<'button'> & {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
};

export function ComputerShiftButton({ rotaRef, shift, times, ...buttonProps }: ComputerShiftButtonProps) {
  const { t } = useTranslation();
  const warnings = useShiftWarnings(rotaRef, shift);
  const summary = useShiftSummary({ rotaRef, shift, times });
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-auto px-1 py-0.5 font-normal"
        aria-label={t('rota.editShift.label', summary)}
        id={shiftButtonId(shift.id)}
        aria-describedby={warnings.describedBy}
        {...buttonProps}
      >
        {times}
      </Button>
      <ShiftWarningDescriptions sentences={warnings.sentences} />
    </>
  );
}
