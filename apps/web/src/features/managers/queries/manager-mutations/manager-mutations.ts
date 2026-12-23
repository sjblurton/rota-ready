import { apiErrorCode, type DepartmentAccessChoice, type Manager } from '@rota-ready/shared';
import {
  CancelledError,
  noop,
  useIsMutating,
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  managerPath,
  managersQuery,
  withAccess,
  withoutManager,
  type ManagerRef,
} from '@/features/managers/queries/manager-queries/manager-queries';
import { apiDelete, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

type SavedChange = ((managers: Manager[]) => Manager[]) | null;

async function refetchLists(
  queryClient: QueryClient,
  venueId: string,
  { alsoDepartments }: { alsoDepartments: boolean },
) {
  await Promise.all([
    queryClient.query({ ...managersQuery(venueId), staleTime: 0 }),
    ...(alsoDepartments ? [queryClient.query({ ...departmentsQuery(venueId), staleTime: 0 })] : []),
  ]);
}

function useSettle(venueId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return async (error: Error | null, saved: SavedChange) => {
    await queryClient.cancelQueries(managersQuery(venueId));
    if (!error) {
      if (saved) {
        queryClient.setQueryData(managersQuery(venueId).queryKey, (current) => current && saved(current));
      }
      refetchLists(queryClient, venueId, { alsoDepartments: false }).catch(noop);
      return;
    }
    try {
      await refetchLists(queryClient, venueId, { alsoDepartments: hasErrorCode(error, apiErrorCode.not_found) });
    } catch (refetchError) {
      if (!(refetchError instanceof CancelledError)) {
        toastApiError(t, refetchError);
      }
    }
  };
}

type ManagerAccessRef = { venueId: string; managerId: string; departmentId: string };

export function useSetManagerAccess({ venueId, managerId, departmentId }: ManagerAccessRef) {
  const { t } = useTranslation();
  const settle = useSettle(venueId);
  return useMutation({
    mutationFn: ({ level }: { level: DepartmentAccessChoice }) =>
      apiPut(`${managerPath({ venueId, managerId })}/access/${departmentId}`, { level }, z.undefined()),
    scope: { id: `manager-access-${managerId}-${departmentId}` },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.not_found)) {
        toast.error(t('managers.access.changedElsewhere'));
      } else {
        toastApiError(t, error);
      }
    },
    onSettled: (_saved, error, change) =>
      settle(error, (managers) => withAccess(managers, managerId, { departmentId, level: change.level })),
  });
}

function removalKey(managerId: string) {
  return ['remove-manager', managerId];
}

export function useIsRemovingManager(managerId: string) {
  return useIsMutating({ mutationKey: removalKey(managerId) }) > 0;
}

export function useRemoveManager({ venueId, managerId }: ManagerRef, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const settle = useSettle(venueId);
  return useMutation({
    mutationKey: removalKey(managerId),
    mutationFn: () => apiDelete(managerPath({ venueId, managerId }), z.undefined()),
    onSuccess,
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.not_found)) {
        onSuccess();
      } else {
        toastApiError(t, error);
      }
    },
    onSettled: (_removed, error) =>
      settle(hasErrorCode(error, apiErrorCode.not_found) ? null : error, (managers) =>
        withoutManager(managers, managerId),
      ),
  });
}
