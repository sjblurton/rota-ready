import { apiErrorCode, publishResultSchema, sendUpdatesResultSchema, usageEventName } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { announceNotSent, announceSent, sendKey, type SentRota } from '@/features/rota/utils/sent-rota/sent-rota';
import { recordUsageEvent } from '@/lib/usage/usage';

interface UsePublishRotaOptions {
  closeDialog: () => void;
}

export function usePublishRota(rotaRef: RotaRef, { closeDialog }: UsePublishRotaOptions) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: sendKey('publish', rotaRef),
    mutationFn: (sent: SentRota) => apiPost(publishPath(sent.rotaRef), undefined, publishResultSchema),
    onSuccess: (result, sent) => {
      markRotaPublished(queryClient, sent.rotaRef);
      forgetOtherRotas(queryClient, sent.rotaRef);
      recordUsageEvent(usageEventName.rota_published, sent.rotaRef.venueId);
      announceSent(sent, result);
    },
    onError: (error, sent) => {
      if (hasErrorCode(error, apiErrorCode.rota_already_published)) {
        markRotaPublished(queryClient, sent.rotaRef);
        forgetOtherRotas(queryClient, sent.rotaRef);
        closeDialog();
        return;
      }
      announceNotSent(sent, error);
      if (!hasErrorCode(error, apiErrorCode.rota_has_no_shifts)) {
        return;
      }
      refetchRotaAfterShiftsChange(queryClient, sent.rotaRef);
      closeDialog();
    },
  });
}

export function useSendUpdates(rotaRef: RotaRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: sendKey('sendUpdates', rotaRef),
    mutationFn: (sent: SentRota) => apiPost(sendUpdatesPath(sent.rotaRef), undefined, sendUpdatesResultSchema),
    onSuccess: (result, sent) => {
      refetchRota(queryClient, sent.rotaRef);
      announceSent(sent, result);
    },
    onError: (error, sent) => {
      announceNotSent(sent, error);
    },
  });
}
