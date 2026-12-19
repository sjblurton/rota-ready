import { type DepartmentAccessChoice } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  forgetManager,
  managerPath,
  managersQuery,
  recordAccess,
} from '@/features/managers/queries/manager-queries/manager-queries';
import { apiDelete, apiPut } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useSetManagerAccess(venueId: string, managerId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ departmentId, level }: { departmentId: string; level: DepartmentAccessChoice }) =>
      apiPut(`${managerPath(venueId, managerId)}/access/${departmentId}`, { level }, z.undefined()),
    onSuccess: (_saved, change) => recordAccess(queryClient, venueId, managerId, change),
    onError: (error) => {
      toastApiError(t, error);
      void queryClient.invalidateQueries(managersQuery(venueId));
    },
  });
}

export function useRemoveManager(venueId: string, managerId: string, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(managerPath(venueId, managerId), z.undefined()),
    onSuccess: () => {
      onSuccess();
      forgetManager(queryClient, venueId, managerId);
    },
    onError: (error) => {
      toastApiError(t, error);
      void queryClient.invalidateQueries(managersQuery(venueId));
    },
  });
}
