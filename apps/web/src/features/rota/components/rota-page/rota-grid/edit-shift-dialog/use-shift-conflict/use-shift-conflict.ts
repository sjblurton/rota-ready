import type { Shift } from '@rota-ready/shared';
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

  function onGone() {
    toast.error(t('rota.shiftChanged.deleted'));
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }

  function onOutOfDate() {
    fetchShiftNow({ rotaRef, shiftId: shift.id })
      .then((now) => {
        if (!now) {
          onGone();
          return;
        }
        setConflict({ seen: shift, now });
      })
      .catch((error: unknown) => toastApiError(t, error));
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

  return { conflict, onOutOfDate, onGone, keepTheirs, clear };
}
