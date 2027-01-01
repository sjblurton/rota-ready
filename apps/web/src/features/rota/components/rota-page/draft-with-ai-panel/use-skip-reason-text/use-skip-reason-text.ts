import { formatLocalDate, shiftSkipCode, type ShiftSkip } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';

export function useSkipReasonText() {
  const { t } = useTranslation();
  const durationText = useDurationText();
  return (reasons: ShiftSkip[]) =>
    reasons
      .map(({ code, minutes = 0, date, department }) => {
        const duration = durationText(minutes);
        if (code === shiftSkipCode.venue_closed && minutes > 0) {
          return t('rota.draft.skip.venue_closed_past', { duration });
        }
        const when = date ? formatLocalDate(date) : '';
        return t(`rota.draft.skip.${code}`, { date: when, duration, department });
      })
      .join('; ');
}
