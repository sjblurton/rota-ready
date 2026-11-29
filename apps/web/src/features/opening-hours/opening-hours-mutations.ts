import { openingHoursSchema, type OpeningHoursRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { openingHoursPath, openingHoursQuery } from '@/features/opening-hours/opening-hours-queries';
import { forgetRotas } from '@/features/rota/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPut } from '@/lib/api';

export function useSetOpeningHours(venueId: string, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: OpeningHoursRequest) =>
      apiPut(openingHoursPath(venueId), request, openingHoursSchema),
    onSuccess: (openingHours) => {
      queryClient.setQueryData(openingHoursQuery(venueId).queryKey, openingHours);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
