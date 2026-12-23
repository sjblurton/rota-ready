import type { Shift } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  refetchRotaAfterShiftsChange,
  removeShiftFromRota,
  shiftPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete } from '@/lib/api/api';

type UseDeleteShiftArguments = {
  rotaRef: RotaRef;
  shift: Shift;
};

export function useDeleteShift({ rotaRef, shift }: UseDeleteShiftArguments) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(shiftPath(rotaRef, shift.id), z.undefined(), { version: shift.version }),
    onSuccess: () => {
      removeShiftFromRota(queryClient, rotaRef, shift.id);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
  });
}
