import { openingHoursSchema, type UsualDayRequest } from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  openingHoursPath,
  openingHoursQuery,
} from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { reloadShiftNeeds } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { apiPut } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

type UseSetOpeningHoursArguments = { withShiftNeeds: boolean; onSuccess: () => void };

function openingHoursMutationKey({ departmentId }: DepartmentRef) {
  return ['opening-hours-change', departmentId];
}

export function useIsSavingOpeningHours(department: DepartmentRef) {
  return useIsMutating({ mutationKey: openingHoursMutationKey(department) }) > 0;
}

export function useSetOpeningHours(
  department: DepartmentRef,
  { withShiftNeeds, onSuccess }: UseSetOpeningHoursArguments,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: openingHoursMutationKey(department),
    mutationFn: (request: UsualDayRequest) => apiPut(openingHoursPath(department), request, openingHoursSchema),
    onSuccess: async (openingHours) => {
      queryClient.setQueryData(openingHoursQuery(department).queryKey, openingHours);
      forgetRotas(queryClient, department.venueId);
      if (withShiftNeeds) {
        await reloadShiftNeeds(queryClient, department).catch((error: unknown) => toastApiError(t, error));
      }
      onSuccess();
    },
    onError: (error) => toastApiError(t, error),
  });
}
