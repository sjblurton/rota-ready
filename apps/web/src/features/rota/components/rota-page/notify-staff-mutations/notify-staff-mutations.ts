import { apiErrorCode, publishResultSchema, sendUpdatesResultSchema } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  markRotaPublished,
  publishPath,
  refetchRota,
  sendUpdatesPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPost, hasErrorCode } from '@/lib/api/api';

interface UsePublishRotaOptions {
  onAlreadyPublished: () => void;
}

export function usePublishRota(
  rotaRef: RotaRef,
  { onAlreadyPublished }: UsePublishRotaOptions,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(publishPath(rotaRef), undefined, publishResultSchema),
    onSuccess: () => {
      markRotaPublished(queryClient, rotaRef);
    },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.rota_already_published)) {
        markRotaPublished(queryClient, rotaRef);
        onAlreadyPublished();
      } else {
        toast.error(apiErrorMessage(t, error));
      }
    },
  });
}

export function useSendUpdates(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiPost(sendUpdatesPath(rotaRef), undefined, sendUpdatesResultSchema),
    onSuccess: () => {
      refetchRota(queryClient, rotaRef);
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}
