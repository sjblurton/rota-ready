import { copyLastWeekResultSchema } from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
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

interface CopyStart {
  button: HTMLButtonElement;
  hadFocus: boolean;
  page: string;
}

export function useCopyLastWeek(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();
  const router = useRouter();
  const isPending = useIsMutating({ mutationKey: copyLastWeekMutationKey(rotaRef) }) > 0;
  const { mutate } = useMutation({
    mutationKey: copyLastWeekMutationKey(rotaRef),
    mutationFn: (_start: CopyStart) => apiPost(copyLastWeekPath(rotaRef), undefined, copyLastWeekResultSchema),
    onSuccess: ({ rota, skippedShifts }) => {
      queryClient.setQueryData(rotaQuery(rotaRef).queryKey, rota);
      forgetOtherRotas(queryClient, rotaRef);
      if (skippedShifts > 0) {
        toast(t('rota.copyLastWeek.skipped', { count: skippedShifts }));
        return;
      }
      if (rota.shifts.length === 0) {
        toast(t('rota.copyLastWeek.nothingToCopy'));
      }
    },
    onError: (error) => {
      refetchRota(queryClient, rotaRef);
      toastApiError(t, error);
    },
    onSettled: (_data, _error, { button, hadFocus, page }) => {
      const isFocusLost = document.activeElement === button || document.activeElement === document.body;
      if (hadFocus && isFocusLost && router.latestLocation.href === page) {
        focusTargets.find(weekHeadingId)?.focus({ preventScroll: true });
      }
    },
  });
  function copy(button: HTMLButtonElement) {
    mutate({ button, hadFocus: document.activeElement === button, page: router.latestLocation.href });
  }
  return { copy, isPending };
}
