import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

const refreshState = { idle: 'idle', loading: 'loading', answered: 'answered', failed: 'failed' } as const;

type RefreshState = (typeof refreshState)[keyof typeof refreshState];

export function useRotaRefreshOnOpen(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [state, setState] = useState<RefreshState>(refreshState.idle);
  const latestAsk = useRef(0);

  function refreshOnOpen(isOpen: boolean) {
    latestAsk.current += 1;
    if (!isOpen) {
      setState(refreshState.idle);
      return;
    }
    const thisAsk = latestAsk.current;
    setState(refreshState.loading);
    const { queryKey, queryFn } = rotaQuery(rotaRef);
    if (typeof queryFn !== 'function') {
      return;
    }
    const options = queryClient.defaultQueryOptions({ queryKey, queryFn });
    queryClient
      .getQueryCache()
      .build(queryClient, options)
      .fetch(options, { cancelRefetch: true })
      .then(() => {
        if (thisAsk === latestAsk.current) {
          setState(refreshState.answered);
        }
      })
      .catch((error: unknown) => {
        if (thisAsk !== latestAsk.current) {
          return;
        }
        setState(refreshState.failed);
        toastApiError(t, error);
      });
  }

  return { refreshOnOpen, rotaIsFresh: state === refreshState.answered };
}
