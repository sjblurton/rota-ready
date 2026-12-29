import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useHasNoInternet } from '@/lib/use-has-no-internet/use-has-no-internet';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';

export function useLastUpdated(token: string) {
  const { dataUpdatedAt, errorUpdatedAt, error, isFetching } = useSuspenseQuery(staffLinkPageQuery(token));
  const isOnline = useIsOnline();
  const isFromAnEarlierOpening = dataUpdatedAt < performance.timeOrigin;
  const isUnconfirmed = !isOnline || error !== null || (isFetching && isFromAnEarlierOpening);
  const hasNoInternet = useHasNoInternet({ isInDoubt: isUnconfirmed, since: errorUpdatedAt });

  if (!isUnconfirmed) {
    return null;
  }
  return { updatedAt: new Date(dataUpdatedAt), isOnline, hasNoInternet };
}
