import {
  addedUnavailableDateSchema,
  unavailableDateSchema,
  type UnavailableDate,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  putInUnavailableDates,
  removeFromUnavailableDates,
  staffMemberUnavailableDatesPath,
} from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete, apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useAddUnavailableDate(
  { venueId, staffMemberId }: StaffMemberRef,
  { onSuccess }: { onSuccess?: () => void } = {},
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UnavailableDateRequest) =>
      apiPost(staffMemberUnavailableDatesPath({ venueId, staffMemberId }), request, addedUnavailableDateSchema),
    onSuccess: (added) => {
      putInUnavailableDates(queryClient, venueId, unavailableDateSchema.parse(added));
      forgetRotas(queryClient, venueId);
      onSuccess?.();
    },
    onError: (error) => toastApiError(t, error),
  });
}

export function useRemoveUnavailableDate(
  venueId: string,
  unavailableDate: UnavailableDate,
  { onSuccess }: { onSuccess?: () => void } = {},
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiDelete(
        `${staffMemberUnavailableDatesPath({ venueId, staffMemberId: unavailableDate.staffMemberId })}/${unavailableDate.id}`,
        z.undefined(),
      ),
    onSuccess: () => {
      removeFromUnavailableDates(queryClient, { venueId, unavailableDateId: unavailableDate.id });
      forgetRotas(queryClient, venueId);
      onSuccess?.();
    },
    onError: (error) => toastApiError(t, error),
  });
}
