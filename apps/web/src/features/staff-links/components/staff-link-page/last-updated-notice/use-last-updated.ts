import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useHasNoInternet } from '@/lib/use-has-no-internet/use-has-no-internet';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';
import { usePageClock } from '@/lib/use-page-clock/use-page-clock';

const USUAL_REFRESH_MS = 3000;

export function useLastUpdated(token: string) {
  const { dataUpdatedAt, refetch } = useSuspenseQuery(staffLinkPageQuery(token));
  const { now, broughtIntoViewAt } = usePageClock();
  const isOnline = useIsOnline();
  const isLate = dataUpdatedAt < broughtIntoViewAt && now - broughtIntoViewAt >= USUAL_REFRESH_MS;
  const isUnconfirmed = !isOnline || isLate;
  const hasNoInternet = useHasNoInternet({ isInDoubt: isUnconfirmed, onBack: () => void refetch() });

  if (!isUnconfirmed) {
    return null;
  }
  return { updatedAt: new Date(dataUpdatedAt), today: new Date(now), isOnline, hasNoInternet, tryAgain: refetch };
}
