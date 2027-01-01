import {
  apiErrorCode,
  publishResultSchema,
  sendUpdatesResultSchema,
  usageEventName,
  type Shift,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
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
import { useTellRotaChanged } from './tell-rota-changed/tell-rota-changed';

interface UsePublishRotaOptions {
  closeDialog: () => void;
}

export function usePublishRota(rotaRef: RotaRef, { closeDialog }: UsePublishRotaOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const tellRotaChanged = useTellRotaChanged(rotaRef);
  return useMutation({
    mutationFn: (seen: Shift[]) => {
      const seenShifts = seen.map(({ id, version }) => ({ id, version }));
      return apiPost(publishPath(rotaRef), { seenShifts }, publishResultSchema);
    },
    onSuccess: async () => {
      await markRotaPublished(queryClient, rotaRef);
      forgetOtherRotas(queryClient, rotaRef);
      recordUsageEvent(usageEventName.rota_published, rotaRef.venueId);
    },
    onError: async (error, seen) => {
      if (hasErrorCode(error, apiErrorCode.rota_already_published)) {
        toast.error(t('rota.publish.alreadyPublished'));
        await markRotaPublished(queryClient, rotaRef);
        refetchRotaAfterShiftsChange(queryClient, rotaRef);
        closeDialog();
        return;
      }
      if (hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
        await tellRotaChanged({ seen, closeDialog });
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

export function useSendUpdates(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(sendUpdatesPath(rotaRef), undefined, sendUpdatesResultSchema),
    onSuccess: () => {
      refetchRota(queryClient, rotaRef);
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
