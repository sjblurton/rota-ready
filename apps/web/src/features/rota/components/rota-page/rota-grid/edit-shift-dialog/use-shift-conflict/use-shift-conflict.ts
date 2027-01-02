import { apiErrorCode, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  fetchShiftNow,
  refetchRotaAfterShiftsChange,
  removeShiftFromRota,
  replaceShiftInRota,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';
import { shiftIsAsRequested } from '../shift-is-as-requested/shift-is-as-requested';
import { useTellShiftChanged, type ShiftConflict } from './tell-shift-changed/tell-shift-changed';

type UseShiftConflictArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  action: 'save' | 'delete';
  isOpen: () => boolean;
  onDone: () => void;
  onAlreadySaved?: (saved: Shift) => void;
  keepTyping: ((theirs: Shift) => void) | undefined;
};

export function useShiftConflict({
  rotaRef,
  shift,
  action,
  isOpen,
  onDone,
  onAlreadySaved,
  keepTyping,
}: UseShiftConflictArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const tellShiftChanged = useTellShiftChanged(rotaRef);

  function sayGone() {
    toast.error(t('rota.shiftChanged.deleted'));
    removeShiftFromRota(queryClient, rotaRef, shift);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function showTheirs({ now }: ShiftConflict) {
    if (keepTyping) {
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      keepTyping(now);
      return;
    }
    replaceShiftInRota(queryClient, rotaRef, now);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function onRefused(error: unknown, request?: ShiftRequest) {
    return fetchShiftNow({ rotaRef, shiftId: shift.id })
      .then((now) => {
        if (!now && action === 'save' && isOpen()) {
          refetchRotaAfterShiftsChange(queryClient, rotaRef);
          return true;
        }
        if (!now) {
          sayGone();
          return true;
        }
        if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
          return false;
        }
        const usualRoleId = staffMembers.find(({ id }) => id === request?.staffMemberId)?.usualRole.id;
        if (request && onAlreadySaved && shiftIsAsRequested(now, request, usualRoleId)) {
          onAlreadySaved(now);
          return true;
        }
        if (!isOpen()) {
          refetchRotaAfterShiftsChange(queryClient, rotaRef);
          return false;
        }
        tellShiftChanged({ conflict: { seen: shift, now }, action, onOk: () => showTheirs({ seen: shift, now }) });
        return true;
      })
      .catch(() => {
        refetchRotaAfterShiftsChange(queryClient, rotaRef);
        return false;
      });
  }

  return { onRefused };
}
