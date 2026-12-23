import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeRowFromRota,
  rowPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete } from '@/lib/api/api';

export function useRemoveRow(rotaRef: RotaRef, staffMemberId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(rowPath(rotaRef, staffMemberId), z.undefined()),
    onSuccess: () => {
      removeRowFromRota(queryClient, rotaRef, staffMemberId);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
  });
}
