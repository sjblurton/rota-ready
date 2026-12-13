import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeRowFromRota,
  rowPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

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
      toastApiError(t, error);
    },
  });
}
