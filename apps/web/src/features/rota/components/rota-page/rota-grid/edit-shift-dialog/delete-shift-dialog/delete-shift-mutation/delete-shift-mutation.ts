import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeShiftFromRota,
  shiftPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete } from '@/lib/api/api';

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
      toast.error(apiErrorMessage(t, error));
    },
  });
}
