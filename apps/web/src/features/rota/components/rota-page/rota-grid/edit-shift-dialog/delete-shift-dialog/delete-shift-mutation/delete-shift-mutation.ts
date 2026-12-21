import { apiErrorCode, type Shift, type ShiftSaveCheck } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeShiftFromRota,
  shiftPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

type UseDeleteShiftArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  onOutOfDate: () => void;
  onGone: () => void;
};

export function useDeleteShift({ rotaRef, shift, onOutOfDate, onGone }: UseDeleteShiftArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (check: Pick<ShiftSaveCheck, 'saveOverChanges'>) =>
      apiDelete(shiftPath(rotaRef, shift.id), z.undefined(), { version: shift.version, ...check }),
    onSuccess: () => {
      removeShiftFromRota(queryClient, rotaRef, shift.id);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
        onOutOfDate();
        return;
      }
      if (hasErrorCode(error, apiErrorCode.not_found)) {
        onGone();
        return;
      }
      toastApiError(t, error);
    },
  });
}
