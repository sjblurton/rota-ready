import { shiftNeedSchema, type ShiftNeedRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import {
  putInShiftNeeds,
  removeFromShiftNeeds,
  shiftNeedPath,
  shiftNeedsPath,
} from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete, apiPost, apiPut } from '@/lib/api/api';

function useShowShiftNeedError() {
  const { t } = useTranslation();
  return (error: Error) => toast.error(apiErrorMessage(t, error));
}

export function useAddShiftNeed(department: DepartmentRef, { onSuccess }: { onSuccess: () => void }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ShiftNeedRequest) => apiPost(shiftNeedsPath(department), request, shiftNeedSchema),
    onSuccess: (added) => {
      putInShiftNeeds(queryClient, department, added);
      onSuccess();
    },
    onError: useShowShiftNeedError(),
  });
}

export function useEditShiftNeed(
  department: DepartmentRef,
  shiftNeedId: string,
  { onSuccess }: { onSuccess: () => void },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ShiftNeedRequest) =>
      apiPut(shiftNeedPath(department, shiftNeedId), request, shiftNeedSchema),
    onSuccess: (edited) => {
      putInShiftNeeds(queryClient, department, edited);
      onSuccess();
    },
    onError: useShowShiftNeedError(),
  });
}

export function useRemoveShiftNeed(
  department: DepartmentRef,
  shiftNeedId: string,
  { onSuccess }: { onSuccess: () => void },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(shiftNeedPath(department, shiftNeedId), z.undefined()),
    onSuccess: () => {
      onSuccess();
      removeFromShiftNeeds(queryClient, department, shiftNeedId);
    },
    onError: useShowShiftNeedError(),
  });
}
