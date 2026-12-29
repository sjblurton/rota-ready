import { queryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';

const WEB_HOST_WAIT_MS = 3000;

function webHostAnswersQuery(afterFailureAt: number) {
  return queryOptions({
    queryKey: ['web-host-answers', afterFailureAt],
    queryFn: () =>
      fetch('/favicon.ico', { cache: 'no-store', signal: AbortSignal.timeout(WEB_HOST_WAIT_MS) })
        .then(() => true)
        .catch(() => false),
    gcTime: 0,
  });
}

export function useLastUpdated(token: string) {
  const { dataUpdatedAt, errorUpdatedAt, error, isFetching } = useSuspenseQuery(staffLinkPageQuery(token));
  const isOnline = useIsOnline();
  const isFromAnEarlierOpening = dataUpdatedAt < performance.timeOrigin;
  const isUnconfirmed = !isOnline || error !== null || (isFetching && isFromAnEarlierOpening);
  const { data: isWebHostAnswering } = useQuery({
    ...webHostAnswersQuery(errorUpdatedAt),
    enabled: isUnconfirmed && isOnline,
  });

  if (!isUnconfirmed) {
    return null;
  }
  return { updatedAt: new Date(dataUpdatedAt), isOnline, hasNoInternet: !isOnline || isWebHostAnswering === false };
}
