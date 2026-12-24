import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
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
  const mutationKey = ['remove-row', rotaRef.venueId, rotaRef.departmentId, rotaRef.weekStart, staffMemberId];
  const isRemoving = useIsMutating({ mutationKey }) > 0;
  const remove = useMutation({
    mutationKey,
    mutationFn: () => apiDelete(rowPath(rotaRef, staffMemberId), z.undefined()),
    onSuccess: () => {
      removeRowFromRota(queryClient, rotaRef, staffMemberId);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
  });
  return { remove, isRemoving };
}
