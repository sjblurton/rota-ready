import type { Shift } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { PhoneShiftButton } from '@/features/rota/components/phone-shift-button/phone-shift-button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftTriggerProps = ComponentProps<'button'> & {
  rotaRef: RotaRef;
  shift: Shift;
  label: string;
  warned: boolean;
};

export function PhoneShiftTrigger({ rotaRef, shift, label, warned, ...buttonProps }: PhoneShiftTriggerProps) {
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned });
  return <PhoneShiftButton shift={shift} label={label} marks={marks} {...buttonProps} />;
}
