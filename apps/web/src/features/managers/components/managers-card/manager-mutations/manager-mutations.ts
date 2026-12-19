import { apiErrorCode, type DepartmentAccessChoice, type Manager } from '@rota-ready/shared';
import { CancelledError, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  managerPath,
  managersQuery,
  withAccess,
  withoutManager,
} from '@/features/managers/queries/manager-queries/manager-queries';
import { apiDelete, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

async function refetchWhatIsSaved(
  queryClient: QueryClient,
  venueId: string,
  { alsoDepartments, saved }: { alsoDepartments: boolean; saved: ((managers: Manager[]) => Manager[]) | null },
) {
  await queryClient.cancelQueries(managersQuery(venueId));
  if (saved) queryClient.setQueryData(managersQuery(venueId).queryKey, (current) => current && saved(current));
  await Promise.all([
    queryClient.query({ ...managersQuery(venueId), staleTime: 0 }),
    ...(alsoDepartments ? [queryClient.query({ ...departmentsQuery(venueId), staleTime: 0 })] : []),
  ]);
}

function useRefetchWhenSettled(venueId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return async (error: Error | null, saved: ((managers: Manager[]) => Manager[]) | null) => {
    try {
      await refetchWhatIsSaved(queryClient, venueId, {
        alsoDepartments: hasErrorCode(error, apiErrorCode.not_found),
        saved: error ? null : saved,
      });
    } catch (refetchError) {
      if (!(refetchError instanceof CancelledError)) toastApiError(t, refetchError);
    }
  };
}

export function useSetManagerAccess(venueId: string, managerId: string, departmentId: string) {
  const { t } = useTranslation();
  const refetchWhenSettled = useRefetchWhenSettled(venueId);
  return useMutation({
    mutationFn: ({ level }: { level: DepartmentAccessChoice }) =>
      apiPut(`${managerPath(venueId, managerId)}/access/${departmentId}`, { level }, z.undefined()),
    scope: { id: `manager-access-${managerId}-${departmentId}` },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.not_found)) toast.error(t('managers.access.changedElsewhere'));
      else toastApiError(t, error);
    },
    onSettled: (_saved, error, change) =>
      refetchWhenSettled(error, (managers) => withAccess(managers, managerId, { departmentId, level: change.level })),
  });
}

export function useRemoveManager(venueId: string, managerId: string, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const refetchWhenSettled = useRefetchWhenSettled(venueId);
  return useMutation({
    mutationFn: () => apiDelete(managerPath(venueId, managerId), z.undefined()),
    onSuccess,
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.not_found)) onSuccess();
      else toastApiError(t, error);
    },
    onSettled: (_removed, error) =>
      refetchWhenSettled(hasErrorCode(error, apiErrorCode.not_found) ? null : error, (managers) =>
        withoutManager(managers, managerId),
      ),
  });
}
