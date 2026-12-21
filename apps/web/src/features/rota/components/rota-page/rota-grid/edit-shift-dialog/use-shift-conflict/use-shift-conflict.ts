import { apiErrorCode, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  fetchShiftNow,
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { shiftIsAsRequested } from '../shift-is-as-requested/shift-is-as-requested';

export interface ShiftConflict {
  seen: Shift;
  now: Shift;
}

type UseShiftConflictArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  isOpen: () => boolean;
  onDone: () => void;
  onAlreadySaved?: (saved: Shift) => void;
};

export function useShiftConflict({ rotaRef, shift, isOpen, onDone, onAlreadySaved }: UseShiftConflictArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [conflict, setConflict] = useState<ShiftConflict>();

  function sayGone() {
    toast.error(t('rota.shiftChanged.deleted'));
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
        if (request && onAlreadySaved && shiftIsAsRequested(now, request)) {
          onAlreadySaved(now);
          return;
        }
        if (!isOpen()) {
          toastApiError(t, error);
          refetchRotaAfterShiftsChange(queryClient, rotaRef);
          return;
        }
        setConflict({ seen: shift, now });
      })
      .catch(() => toastApiError(t, error));
  }

  function showTheirs() {
    if (!conflict) {
      return;
    }
    replaceShiftInRota(queryClient, rotaRef, conflict.now);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    setConflict(undefined);
    onDone();
  }

  return { conflict, onRefused, showTheirs };
}
