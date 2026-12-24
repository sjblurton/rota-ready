import { discardPreviewSchema } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  discardChangesPath,
  forgetOtherRotas,
  refetchRota,
  rotaQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiGet, apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function usePreviewDiscard(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiGet(discardChangesPath(rotaRef), discardPreviewSchema),
    onSuccess: () => {
      refetchRota(queryClient, rotaRef);
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}

export function useDiscardSeenChanges(rotaRef: RotaRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (seen: string) => apiPost(discardChangesPath(rotaRef), { seen }, z.undefined()),
    onSuccess: async () => {
      forgetOtherRotas(queryClient, rotaRef);
      await queryClient.cancelQueries({ queryKey: rotaQuery(rotaRef).queryKey, exact: true });
      await queryClient.query({ ...rotaQuery(rotaRef), staleTime: 0 }).catch(() => undefined);
    },
    onError: () => {
      refetchRota(queryClient, rotaRef);
    },
  });
}
