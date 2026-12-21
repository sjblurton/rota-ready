import { notifyManager, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

function useTimesLoaded(rotaRef: RotaRef) {
  const queryClient = useQueryClient();
  const subscribe = (onChange: () => void) => queryClient.getQueryCache().subscribe(notifyManager.batchCalls(onChange));
  return useSyncExternalStore(
    subscribe,
    () => queryClient.getQueryState(rotaQuery(rotaRef).queryKey)?.dataUpdateCount ?? 0,
  );
}

export function useRotaRefreshOnOpen(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const timesLoaded = useTimesLoaded(rotaRef);
  const [timesLoadedOnOpen, setTimesLoadedOnOpen] = useState<number | null>(null);
  const latestAsk = useRef(0);

  function refreshOnOpen(isOpen: boolean) {
    latestAsk.current += 1;
    if (!isOpen) {
      setTimesLoadedOnOpen(null);
      return;
    }
    const thisAsk = latestAsk.current;
    const options = queryClient.defaultQueryOptions(rotaQuery(rotaRef));
    setTimesLoadedOnOpen(timesLoaded);
    queryClient
      .getQueryCache()
      .build(queryClient, options)
      .fetch(options, { cancelRefetch: true })
      .catch((error: unknown) => {
        if (thisAsk === latestAsk.current) {
          toastApiError(t, error);
        }
      });
  }

  return { refreshOnOpen, rotaIsFresh: timesLoadedOnOpen !== null && timesLoaded > timesLoadedOnOpen };
}
