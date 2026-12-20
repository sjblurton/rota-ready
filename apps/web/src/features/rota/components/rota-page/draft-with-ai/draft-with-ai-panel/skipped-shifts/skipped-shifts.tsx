import { formatLocalDate, shiftSkipCode, UNTIL_CLOSE_END, type ShiftSkip, type SkippedShift } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

type DurationText = (minutes: number) => string;

function reasonText(t: TFunction, durationText: DurationText, { code, minutes = 0, date, department }: ShiftSkip) {
  const when = date ? formatLocalDate(date) : '';
  const duration = durationText(minutes);
  if (code === shiftSkipCode.venue_closed && minutes > 0) {
    return t('rota.draft.skip.venue_closed_past', { duration });
  }
  return t(`rota.draft.skip.${code}`, { date: when, duration, department });
}

function shiftText(t: TFunction, { staffMember, date, start, end }: SkippedShift) {
  const endText = end === UNTIL_CLOSE_END ? t('rota.draft.skipClose') : end;
  const when = date && start && endText ? `${formatLocalDate(date)}, ${start}–${endText}` : null;
  return [staffMember, when].filter(Boolean).join(', ');
}

interface SkippedShiftsProps {
  skipped: SkippedShift[];
}

export function SkippedShifts({ skipped }: SkippedShiftsProps) {
  const { t } = useTranslation();
  const durationText = useDurationText();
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
            {shift.reasons.map((reason) => reasonText(t, durationText, reason)).join('; ')}
          </li>
        ))}
      </ul>
    </details>
  );
}
