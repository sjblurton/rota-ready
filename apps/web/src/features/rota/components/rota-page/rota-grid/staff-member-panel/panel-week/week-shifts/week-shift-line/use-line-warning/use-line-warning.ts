import type { Shift } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '../../../../../use-phone-shift-marks/use-phone-shift-marks';

type UseLineWarningArguments = { rotaRef: RotaRef; shift: Shift; warned: boolean };

export function useLineWarning({ rotaRef, shift, warned }: UseLineWarningArguments) {
  const { t } = useTranslation();
  const id = useId();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned });
  if (!marks.warning && !marks.closed) {
    return null;
  }
  const words = [
    t('rota.phone.hasWarning'),
    ...(shift.noCloseTime ? [t('rota.noCloseTime')] : []),
    ...(shift.notFollowingClose ? [t('rota.notFollowingClose')] : []),
    ...(marks.closed ? [t('rota.venueClosed')] : []),
  ].join(', ');
  return { id, words };
}
