import { apiErrorCode, publishResultSchema, sendUpdatesResultSchema, usageEventName } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  forgetOtherRotas,
  markRotaPublished,
  publishPath,
  refetchRota,
  refetchRotaAfterShiftsChange,
  sendUpdatesPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPost, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { recordUsageEvent } from '@/lib/usage/usage';

interface UseSendUpdatesOptions {
  showResult: () => void;
}

interface UsePublishRotaOptions extends UseSendUpdatesOptions {
  closeDialog: () => void;
}

export function usePublishRota(rotaRef: RotaRef, { closeDialog, showResult }: UsePublishRotaOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(publishPath(rotaRef), undefined, publishResultSchema),
    onSuccess: () => {
      markRotaPublished(queryClient, rotaRef);
      forgetOtherRotas(queryClient, rotaRef);
      recordUsageEvent(usageEventName.rota_published, rotaRef.venueId);
      showResult();
    },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.rota_already_published)) {
        markRotaPublished(queryClient, rotaRef);
        forgetOtherRotas(queryClient, rotaRef);
        closeDialog();
        return;
      }
      toastApiError(t, error);
      if (!hasErrorCode(error, apiErrorCode.rota_has_no_shifts)) {
        return;
      }
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      closeDialog();
    },
  });
}

export function useSendUpdates(rotaRef: RotaRef, { showResult }: UseSendUpdatesOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(sendUpdatesPath(rotaRef), undefined, sendUpdatesResultSchema),
    onSuccess: () => {
      refetchRota(queryClient, rotaRef);
      showResult();
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
