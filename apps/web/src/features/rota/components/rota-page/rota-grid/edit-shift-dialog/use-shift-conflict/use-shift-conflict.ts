import { apiErrorCode, type Shift } from '@rota-ready/shared';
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

export interface ShiftConflict {
  seen: Shift;
  now: Shift;
}

type UseShiftConflictArguments = { rotaRef: RotaRef; shift: Shift; onDone: () => void };

export function useShiftConflict({ rotaRef, shift, onDone }: UseShiftConflictArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [conflict, setConflict] = useState<ShiftConflict>();

  function sayGone() {
    toast.error(t('rota.shiftChanged.deleted'));
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function onRefused(error: unknown) {
    fetchShiftNow({ rotaRef, shiftId: shift.id })
      .then((now) => {
        if (!now) {
          sayGone();
          return;
        }
        if (hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
          setConflict({ seen: shift, now });
          return;
        }
        toastApiError(t, error);
      })
      .catch((lookupError: unknown) => toastApiError(t, lookupError));
  }

  function keepTheirs() {
    if (!conflict) {
      return;
    }
    replaceShiftInRota(queryClient, rotaRef, conflict.now);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    setConflict(undefined);
    onDone();
  }

  function clear() {
    setConflict(undefined);
  }

  return { conflict, onRefused, keepTheirs, clear };
}
