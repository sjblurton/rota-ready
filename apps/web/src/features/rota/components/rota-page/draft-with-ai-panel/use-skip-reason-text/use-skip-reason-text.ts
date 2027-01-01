import { formatLocalDate, shiftSkipCode, type ReceivedShiftSkip } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';
import en from '@/i18n/locales/en.json';

type ReasonKey = keyof typeof en.rota.draft.skip;

const hasWordsFor = (code: string): code is ReasonKey => Object.hasOwn(en.rota.draft.skip, code);

export function useSkipReasonText() {
  const { t } = useTranslation();
  const durationText = useDurationText();
  return (reasons: ReceivedShiftSkip[]) =>
    reasons
      .map(({ code, minutes = 0, date, department }) => {
        const duration = durationText(minutes);
        if (code === shiftSkipCode.venue_closed && minutes > 0) {
          return t('rota.draft.skip.venue_closed_past', { duration });
        }
        if (!hasWordsFor(code)) {
          return t('rota.draft.skipUnknown');
        }
        const when = date ? formatLocalDate(date) : '';
        return t(`rota.draft.skip.${code}`, { date: when, duration, department });
      })
      .join('; ');
}
