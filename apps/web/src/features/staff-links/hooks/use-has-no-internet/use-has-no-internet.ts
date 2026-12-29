import { queryOptions, useQuery } from '@tanstack/react-query';
import { useIsOnline } from '@/features/staff-links/hooks/use-is-online/use-is-online';

const WEB_HOST_WAIT_MS = 3000;

function webHostAnswersQuery(onBack?: () => void) {
  return queryOptions({
    queryKey: ['web-host-answers'],
    queryFn: async ({ client, queryKey }) => {
      const wasAnswering = client.getQueryData(queryKey);
      const isAnswering = await fetch('/favicon.svg', {
        cache: 'no-store',
        signal: AbortSignal.timeout(WEB_HOST_WAIT_MS),
      })
        .then(() => true)
        .catch(() => false);
      if (isAnswering && wasAnswering === false) {
        onBack?.();
      }
      return isAnswering;
    },
    refetchInterval: (query) => (query.state.data === false ? WEB_HOST_WAIT_MS : false),
    gcTime: 0,
  });
}

type UseHasNoInternetArguments = { isInDoubt: boolean; onBack?: () => void };

export function useHasNoInternet({ isInDoubt, onBack }: UseHasNoInternetArguments) {
  const isOnline = useIsOnline();
  const { data: isWebHostAnswering } = useQuery({ ...webHostAnswersQuery(onBack), subscribed: isInDoubt && isOnline });
  return isInDoubt && (!isOnline || isWebHostAnswering === false);
}
