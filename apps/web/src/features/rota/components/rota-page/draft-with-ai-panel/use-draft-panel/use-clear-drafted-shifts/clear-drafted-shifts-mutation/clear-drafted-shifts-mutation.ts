import { apiErrorCode, clearedDraftedShiftsSchema, type Shift } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { seenShiftsBody } from '@/features/rota/components/rota-page/seen-shifts-body/seen-shifts-body';
import {
  refetchRotaAfterShiftsChange,
  removeShiftsFromRota,
  rotaPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete, hasErrorCode } from '@/lib/api/api';

type ClearDraftedShiftsVariables = { shiftIds: string[]; seen: Shift[] };

export function useClearDraftedShiftsMutation(rotaRef: RotaRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shiftIds, seen }: ClearDraftedShiftsVariables) =>
      apiDelete(`${rotaPath(rotaRef)}/drafted-shifts`, clearedDraftedShiftsSchema, {
        shiftIds,
        ...seenShiftsBody(seen),
      }),
    onSuccess: ({ removedShiftIds }) => removeShiftsFromRota(queryClient, rotaRef, removedShiftIds),
    onSettled: (_cleared, error) => {
      if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
        refetchRotaAfterShiftsChange(queryClient, rotaRef);
      }
    },
  });
}
