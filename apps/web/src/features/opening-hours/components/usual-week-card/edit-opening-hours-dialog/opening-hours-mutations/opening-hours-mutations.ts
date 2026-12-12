import { openingHoursSchema, type UsualDayRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  openingHoursPath,
  openingHoursQuery,
  type DepartmentRef,
} from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { reloadShiftNeeds } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPut } from '@/lib/api/api';

export function useSetOpeningHours(
  department: DepartmentRef,
  { withShiftNeeds, onSuccess }: { withShiftNeeds: boolean; onSuccess: () => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UsualDayRequest) =>
      apiPut(openingHoursPath(department), request, openingHoursSchema),
    onSuccess: async (openingHours) => {
      queryClient.setQueryData(openingHoursQuery(department).queryKey, openingHours);
      forgetRotas(queryClient, department.venueId);
      if (withShiftNeeds) await reloadShiftNeeds(queryClient, department);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
