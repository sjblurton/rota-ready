import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useRotaRefreshOnOpen(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { dataUpdatedAt } = useQuery(rotaQuery(rotaRef));
  const [updatedAtOnOpen, setUpdatedAtOnOpen] = useState<number | null>(null);
  const latestAsk = useRef(0);

  function refreshOnOpen(isOpen: boolean) {
    latestAsk.current += 1;
    if (!isOpen) {
      setUpdatedAtOnOpen(null);
      return;
    }
    const thisAsk = latestAsk.current;
    const options = queryClient.defaultQueryOptions(rotaQuery(rotaRef));
    setUpdatedAtOnOpen(queryClient.getQueryState(options.queryKey)?.dataUpdatedAt ?? 0);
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

  return { refreshOnOpen, rotaIsFresh: updatedAtOnOpen !== null && dataUpdatedAt > updatedAtOnOpen };
}
