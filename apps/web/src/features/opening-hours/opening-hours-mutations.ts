import { openingHoursSchema, type OpeningHoursRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  openingHoursPath,
  openingHoursQuery,
  type DepartmentRef,
} from '@/features/opening-hours/opening-hours-queries';
import { forgetRotas } from '@/features/rota/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPut } from '@/lib/api';

export function useSetOpeningHours(department: DepartmentRef, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: OpeningHoursRequest) =>
      apiPut(openingHoursPath(department), request, openingHoursSchema),
    onSuccess: (openingHours) => {
      queryClient.setQueryData(openingHoursQuery(department).queryKey, openingHours);
      forgetRotas(queryClient, department.venueId);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
