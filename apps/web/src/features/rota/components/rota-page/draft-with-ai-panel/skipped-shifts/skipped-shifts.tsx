import { formatLocalDate, UNTIL_CLOSE_END, type ReceivedSkippedShift } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useSkipReasonText } from '../use-skip-reason-text/use-skip-reason-text';

function shiftText(t: TFunction, { staffMember, date, start, end }: ReceivedSkippedShift) {
  const endText = end === UNTIL_CLOSE_END ? t('rota.draft.skipClose') : end;
  const when = date && start && endText ? `${formatLocalDate(date)}, ${start}–${endText}` : null;
  return [staffMember, when].filter(Boolean).join(', ');
}

interface SkippedShiftsProps {
  skipped: ReceivedSkippedShift[];
}

export function SkippedShifts({ skipped }: SkippedShiftsProps) {
  const { t } = useTranslation();
  const reasonText = useSkipReasonText();
  if (skipped.length === 0) {
    return null;
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer">{t('rota.draft.skipped', { count: skipped.length })}</summary>
      <ul className="mt-2 flex flex-col gap-2">
        {skipped.map((shift, index) => (
          <li key={index}>
            {shiftText(t, shift)}
            {': '}
            {reasonText(shift.reasons)}
          </li>
        ))}
      </ul>
    </details>
  );
}
