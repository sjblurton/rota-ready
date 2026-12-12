import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeRowFromRota,
  rowPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete } from '@/lib/api/api';

export function useRemoveRow(rotaRef: RotaRef, staffMemberId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(rowPath(rotaRef, staffMemberId), z.undefined()),
    onSuccess: () => {
      removeRowFromRota(queryClient, rotaRef, staffMemberId);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}
