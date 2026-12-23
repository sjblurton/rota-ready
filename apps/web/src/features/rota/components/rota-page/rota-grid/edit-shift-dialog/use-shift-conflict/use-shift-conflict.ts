import { apiErrorCode, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  fetchShiftNow,
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { shiftIsAsRequested } from '../shift-is-as-requested/shift-is-as-requested';
import { useTellShiftChanged, type ShiftConflict } from './tell-shift-changed/tell-shift-changed';

type UseShiftConflictArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  action: 'save' | 'delete';
  isOpen: () => boolean;
  onDone: () => void;
  onAlreadySaved?: (saved: Shift) => void;
};

export function useShiftConflict({
  rotaRef,
  shift,
  action,
  isOpen,
  onDone,
  onAlreadySaved,
}: UseShiftConflictArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { staffMembers } = useRotaWeek(rotaRef);
  const tellShiftChanged = useTellShiftChanged(rotaRef);

  function sayGone() {
    toast.error(t('rota.shiftChanged.deleted'));
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function showTheirs({ now }: ShiftConflict) {
    replaceShiftInRota(queryClient, rotaRef, now);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function onRefused(error: unknown, request?: ShiftRequest) {
    return fetchShiftNow({ rotaRef, shiftId: shift.id })
      .then((now) => {
        if (!now) {
          sayGone();
          return;
        }
        if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
          toastApiError(t, error);
          return;
        }
        const usualRoleId = staffMembers.find(({ id }) => id === request?.staffMemberId)?.usualRole.id;
        if (request && onAlreadySaved && shiftIsAsRequested(now, request, usualRoleId)) {
          onAlreadySaved(now);
          return;
        }
        if (!isOpen()) {
          toastApiError(t, error);
          refetchRotaAfterShiftsChange(queryClient, rotaRef);
          return;
        }
        tellShiftChanged({ conflict: { seen: shift, now }, action, onOk: () => showTheirs({ seen: shift, now }) });
      })
      .catch(() => {
        toastApiError(t, error);
        refetchRotaAfterShiftsChange(queryClient, rotaRef);
      });
  }

  return { onRefused };
}
