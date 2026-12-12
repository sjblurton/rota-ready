import {
  addedUnavailableDateSchema,
  unavailableDateSchema,
  type UnavailableDate,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  putInUnavailableDates,
  removeFromUnavailableDates,
  staffMemberUnavailableDatesPath,
} from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete, apiPost } from '@/lib/api/api';

export function useAddUnavailableDate(
  venueId: string,
  staffMemberId: string,
  { onSuccess }: { onSuccess: () => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UnavailableDateRequest) =>
      apiPost(staffMemberUnavailableDatesPath(venueId, staffMemberId), request, addedUnavailableDateSchema),
    onSuccess: (added) => {
      putInUnavailableDates(queryClient, venueId, unavailableDateSchema.parse(added));
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}

export function useRemoveUnavailableDate(venueId: string, unavailableDate: UnavailableDate) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiDelete(
        `${staffMemberUnavailableDatesPath(venueId, unavailableDate.staffMemberId)}/${unavailableDate.id}`,
        z.undefined(),
      ),
    onSuccess: () => {
      removeFromUnavailableDates(queryClient, venueId, unavailableDate.id);
      forgetRotas(queryClient, venueId);
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
