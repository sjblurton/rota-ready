import { copyLastWeekResultSchema } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  copyLastWeekPath,
  forgetOtherRotas,
  refetchRota,
  rotaQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useCopyLastWeek(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(copyLastWeekPath(rotaRef), undefined, copyLastWeekResultSchema),
    onSuccess: ({ rota, skippedShifts }) => {
      queryClient.setQueryData(rotaQuery(rotaRef).queryKey, rota);
      forgetOtherRotas(queryClient, rotaRef);
      if (skippedShifts > 0) {
        toast(t('rota.copyLastWeek.skipped', { count: skippedShifts }));
      } else if (rota.shifts.length === 0) {
        toast(t('rota.copyLastWeek.nothingToCopy'));
      }
    },
    onError: (error) => {
      refetchRota(queryClient, rotaRef);
      toastApiError(t, error);
    },
  });
}
