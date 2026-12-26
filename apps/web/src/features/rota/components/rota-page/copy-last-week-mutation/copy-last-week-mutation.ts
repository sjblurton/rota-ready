import { copyLastWeekResultSchema } from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  copyLastWeekPath,
  forgetOtherRotas,
  refetchRota,
  rotaQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { weekHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

function copyLastWeekMutationKey({ venueId, departmentId, weekStart }: RotaRef) {
  return ['copy-last-week', venueId, departmentId, weekStart];
}

function isFocusLost() {
  const focused = document.activeElement;
  return focused === document.body || focused?.matches(':disabled') === true;
}

export function useCopyLastWeek(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();
  const isPending = useIsMutating({ mutationKey: copyLastWeekMutationKey(rotaRef) }) > 0;
  const { mutate } = useMutation({
    mutationKey: copyLastWeekMutationKey(rotaRef),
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
    onSettled: () => {
      if (isFocusLost()) {
        focusTargets.focus(weekHeadingId);
      }
    },
  });
  return { mutate, isPending };
}
