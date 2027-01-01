import {
  apiErrorCode,
  publishResultSchema,
  sendUpdatesResultSchema,
  usageEventName,
  type Shift,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SeenRota } from '@/features/rota/components/rota-page/use-seen-shifts/use-seen-shifts';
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

interface NotifyMutationOptions {
  closeDialog: () => void;
}

function seenShiftsBody(seen: Shift[]) {
  return { seenShifts: seen.map(({ id, version }) => ({ id, version })) };
}

export function usePublishRota(rotaRef: RotaRef, { closeDialog }: NotifyMutationOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const tellRotaChanged = useTellRotaChanged(rotaRef, 'publish');
  return useMutation({
    mutationFn: (seen: SeenRota) => apiPost(publishPath(rotaRef), seenShiftsBody(seen.shifts), publishResultSchema),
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
        await tellRotaChanged({ seen: seen.shifts, staffWhenSeen: seen.staffMembers, closeDialog });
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

export function useSendUpdates(rotaRef: RotaRef, { closeDialog }: NotifyMutationOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const tellRotaChanged = useTellRotaChanged(rotaRef, 'sendUpdates');
  return useMutation({
    mutationFn: (seen: SeenRota) =>
      apiPost(sendUpdatesPath(rotaRef), seenShiftsBody(seen.shifts), sendUpdatesResultSchema),
    onSuccess: () => {
      refetchRota(queryClient, rotaRef);
    },
    onError: async (error, seen) => {
      if (hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
        await tellRotaChanged({ seen: seen.shifts, staffWhenSeen: seen.staffMembers, closeDialog });
        return;
      }
      toastApiError(t, error);
    },
  });
}
