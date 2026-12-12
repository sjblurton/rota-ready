import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeShiftFromRota,
  shiftPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useDeleteShift(rotaRef: RotaRef, shiftId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(shiftPath(rotaRef, shiftId), z.undefined()),
    onSuccess: () => {
      removeShiftFromRota(queryClient, rotaRef, shiftId);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
