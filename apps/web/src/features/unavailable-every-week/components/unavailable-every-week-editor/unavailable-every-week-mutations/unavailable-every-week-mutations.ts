import {
  addedUnavailableEveryWeekSchema,
  unavailableEveryWeekSchema,
  type UnavailableEveryWeek,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  putInUnavailableEveryWeek,
  removeFromUnavailableEveryWeek,
  staffMemberUnavailableEveryWeekPath,
} from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete, apiPost } from '@/lib/api/api';

export function useAddUnavailableEveryWeek(
  venueId: string,
  staffMemberId: string,
  { onSuccess }: { onSuccess: () => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UnavailableEveryWeekRequest) =>
      apiPost(staffMemberUnavailableEveryWeekPath(venueId, staffMemberId), request, addedUnavailableEveryWeekSchema),
    onSuccess: (added) => {
      putInUnavailableEveryWeek(queryClient, venueId, unavailableEveryWeekSchema.parse(added));
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}

export function useRemoveUnavailableEveryWeek(venueId: string, entry: UnavailableEveryWeek) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiDelete(`${staffMemberUnavailableEveryWeekPath(venueId, entry.staffMemberId)}/${entry.id}`, z.undefined()),
    onSuccess: () => {
      removeFromUnavailableEveryWeek(queryClient, venueId, entry.id);
      forgetRotas(queryClient, venueId);
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
