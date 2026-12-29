import { queryOptions, useQuery } from '@tanstack/react-query';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';

const WEB_HOST_WAIT_MS = 3000;

function webHostAnswersQuery(since: number) {
  return queryOptions({
    queryKey: ['web-host-answers', since],
    queryFn: () =>
      fetch('/favicon.svg', { cache: 'no-store', signal: AbortSignal.timeout(WEB_HOST_WAIT_MS) })
        .then(() => true)
        .catch(() => false),
    gcTime: 0,
  });
}

type UseHasNoInternetArguments = { isInDoubt: boolean; since: number };

export function useHasNoInternet({ isInDoubt, since }: UseHasNoInternetArguments) {
  const isOnline = useIsOnline();
  const { data: isWebHostAnswering } = useQuery({ ...webHostAnswersQuery(since), enabled: isInDoubt && isOnline });
  return isInDoubt && (!isOnline || isWebHostAnswering === false);
}
