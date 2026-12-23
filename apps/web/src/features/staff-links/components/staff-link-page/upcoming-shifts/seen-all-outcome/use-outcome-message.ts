import { useTranslation } from 'react-i18next';
import type { SeenAllOutcome } from '../use-seen-all/use-seen-all';

type UseOutcomeMessageArguments = { outcome: SeenAllOutcome | null; stillUnseenCount: number };

export function useOutcomeMessage({ outcome, stillUnseenCount }: UseOutcomeMessageArguments) {
  const { t } = useTranslation();
  if (!outcome) {
    return null;
  }
  const { seenCount, newTimesCount, refreshed } = outcome;
  if (!refreshed) {
    return seenCount === 0 ? t('staffLink.page.seenNoneReload') : t('staffLink.page.seenReload', { count: seenCount });
  }
  const stillUnseenOthers = stillUnseenCount - newTimesCount;
  return [
    seenCount === 0 ? t('staffLink.page.seenNone') : t('staffLink.page.seenCount', { count: seenCount }),
    stillUnseenOthers > 0 && t('staffLink.page.stillUnseen', { count: stillUnseenOthers }),
    newTimesCount > 0 && t('staffLink.page.timesChanged', { count: newTimesCount }),
  ]
    .filter(Boolean)
    .join(' ');
}
