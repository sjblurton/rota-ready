import {
  addedUnavailableEveryWeekSchema,
  unavailableEveryWeekSchema,
  type UnavailableEveryWeek,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  putInUnavailableEveryWeek,
  removeFromUnavailableEveryWeek,
  staffMemberUnavailableEveryWeekPath,
} from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete, apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useAddUnavailableEveryWeek(
  { venueId, staffMemberId }: StaffMemberRef,
  { onSuccess }: { onSuccess?: () => void } = {},
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UnavailableEveryWeekRequest) =>
      apiPost(
        staffMemberUnavailableEveryWeekPath({ venueId, staffMemberId }),
        request,
        addedUnavailableEveryWeekSchema,
      ),
    onSuccess: (added) => {
      putInUnavailableEveryWeek(queryClient, venueId, unavailableEveryWeekSchema.parse(added));
      forgetRotas(queryClient, venueId);
      onSuccess?.();
    },
    onError: (error) => toastApiError(t, error),
  });
}

export function useRemoveUnavailableEveryWeek(
  venueId: string,
  entry: UnavailableEveryWeek,
  { onSuccess }: { onSuccess?: () => void } = {},
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiDelete(
        `${staffMemberUnavailableEveryWeekPath({ venueId, staffMemberId: entry.staffMemberId })}/${entry.id}`,
        z.undefined(),
      ),
    onSuccess: () => {
      removeFromUnavailableEveryWeek(queryClient, { venueId, entryId: entry.id });
      forgetRotas(queryClient, venueId);
      onSuccess?.();
    },
    onError: (error) => toastApiError(t, error),
  });
}
