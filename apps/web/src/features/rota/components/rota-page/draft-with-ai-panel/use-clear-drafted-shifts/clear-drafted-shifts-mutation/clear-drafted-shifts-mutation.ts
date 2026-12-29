import { clearedDraftedShiftsSchema } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  refetchRotaAfterShiftsChange,
  removeShiftsFromRota,
  rotaPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete } from '@/lib/api/api';

export function useClearDraftedShiftsMutation(rotaRef: RotaRef, onCleared: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shiftIds: string[]) =>
      apiDelete(`${rotaPath(rotaRef)}/drafted-shifts`, clearedDraftedShiftsSchema, { shiftIds }),
    onSuccess: ({ removedShiftIds }) => {
      removeShiftsFromRota(queryClient, rotaRef, removedShiftIds);
      onCleared();
    },
    onSettled: () => refetchRotaAfterShiftsChange(queryClient, rotaRef),
  });
}
