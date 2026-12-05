import {
  apiErrorCode,
  unavailableDateSchema,
  validationMessage,
  type UnavailableDate,
  type UnavailableDateForm,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  putInUnavailableDates,
  removeFromUnavailableDates,
  staffMemberUnavailableDatesPath,
} from '@/features/unavailable-dates/unavailable-date-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete, apiPost, hasErrorCode } from '@/lib/api';

type UnavailableDateFormReturn = UseFormReturn<UnavailableDateForm, unknown, UnavailableDateRequest>;

export function useAddUnavailableDate(
  venueId: string,
  staffMemberId: string,
  { form, onSuccess }: { form: UnavailableDateFormReturn; onSuccess: () => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UnavailableDateRequest) =>
      apiPost(staffMemberUnavailableDatesPath(venueId, staffMemberId), request, unavailableDateSchema),
    onSuccess: (added) => {
      putInUnavailableDates(queryClient, venueId, added);
      onSuccess();
    },
    onError: (error) => {
      if (hasErrorCode(error, apiErrorCode.unavailable_date_past)) {
        form.setError('firstDate', { message: validationMessage.unavailableDatePast });
      } else {
        toast.error(apiErrorMessage(t, error));
      }
    },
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
    onSuccess: () => removeFromUnavailableDates(queryClient, venueId, unavailableDate.id),
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
