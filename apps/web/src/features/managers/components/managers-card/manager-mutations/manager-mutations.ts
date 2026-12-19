import { apiErrorCode, type DepartmentAccessChoice } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  forgetManager,
  managerPath,
  managersQuery,
  recordAccess,
} from '@/features/managers/queries/manager-queries/manager-queries';
import { apiDelete, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useSetManagerAccess(venueId: string, managerId: string, departmentId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ level }: { level: DepartmentAccessChoice }) =>
      apiPut(`${managerPath(venueId, managerId)}/access/${departmentId}`, { level }, z.undefined()),
    scope: { id: `manager-access-${managerId}-${departmentId}` },
    onSuccess: (_saved, change) => recordAccess(queryClient, venueId, managerId, { departmentId, level: change.level }),
    onError: async (error) => {
      if (!hasErrorCode(error, apiErrorCode.not_found)) {
        toastApiError(t, error);
        return;
      }
      await Promise.all([
        queryClient.query({ ...managersQuery(venueId), staleTime: 0 }),
        queryClient.query({ ...departmentsQuery(venueId), staleTime: 0 }),
      ]);
      toast.error(t('managers.access.changedElsewhere'));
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
      if (!hasErrorCode(error, apiErrorCode.not_found)) {
        toastApiError(t, error);
        return;
      }
      onSuccess();
      forgetManager(queryClient, venueId, managerId);
    },
  });
}
