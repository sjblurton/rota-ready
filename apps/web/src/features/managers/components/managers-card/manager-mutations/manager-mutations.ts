import { type DepartmentAccessChoice } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { forgetManager, managerPath, recordAccess } from '@/features/managers/queries/manager-queries/manager-queries';
import { apiDelete, apiPut } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useSetManagerAccess(venueId: string, managerId: string, departmentId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ level }: { level: DepartmentAccessChoice }) =>
      apiPut(`${managerPath(venueId, managerId)}/access/${departmentId}`, { level }, z.undefined()),
    scope: { id: `manager-access-${managerId}-${departmentId}` },
    onSuccess: (_saved, change) => recordAccess(queryClient, venueId, managerId, { departmentId, level: change.level }),
    onError: (error) => toastApiError(t, error),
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
    onError: (error) => toastApiError(t, error),
  });
}
