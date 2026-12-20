import { useTranslation } from 'react-i18next';
import type { ConfirmAllOutcome } from '../use-confirm-weeks/use-confirm-weeks';

type UseOutcomeMessageArguments = { outcome: ConfirmAllOutcome | null; stillPendingCount: number };

export function useOutcomeMessage({ outcome, stillPendingCount }: UseOutcomeMessageArguments) {
  const { t } = useTranslation();
  if (!outcome) {
    return null;
  }
  const { confirmedCount, newTimesCount, refreshed } = outcome;
  if (!refreshed) {
    return confirmedCount === 0
      ? t('staffLink.page.confirmedNoneReload')
      : t('staffLink.page.confirmedReload', { count: confirmedCount });
  }
  return [
    confirmedCount === 0
      ? t('staffLink.page.confirmedNone')
      : t('staffLink.page.confirmedCount', { count: confirmedCount }),
    stillPendingCount > 0 && t('staffLink.page.stillPending', { count: stillPendingCount }),
    newTimesCount > 0 && t('staffLink.page.timesChanged', { count: newTimesCount }),
  ]
    .filter(Boolean)
    .join(' ');
}
