import {
  apiErrorCode,
  specialDaySchema,
  validationMessage,
  type SpecialDayForm,
  type SpecialDayRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  putInSpecialDays,
  refetchSpecialDays,
  removeFromSpecialDays,
  specialDayPath,
  specialDaysPath,
} from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiDelete, apiPost, apiPut, hasErrorCode } from '@/lib/api/api';

type SpecialDayFormReturn = UseFormReturn<SpecialDayForm, unknown, SpecialDayRequest>;

interface UseSpecialDayFormMutationOptions {
  form: SpecialDayFormReturn;
  onSuccess: () => void;
}

const dateMessages = [
  { code: apiErrorCode.special_day_taken, message: validationMessage.specialDayTaken },
  { code: apiErrorCode.special_day_past, message: validationMessage.specialDayPast },
  { code: apiErrorCode.special_day_not_bank_holiday, message: validationMessage.specialDayNotBankHoliday },
];

function useShowSpecialDayError(form: SpecialDayFormReturn) {
  const { t } = useTranslation();
  return (error: Error) => {
    const dateMessage = dateMessages.find(({ code }) => hasErrorCode(error, code));
    if (dateMessage) {
      form.setError('date', { message: dateMessage.message });
    } else {
      toast.error(apiErrorMessage(t, error));
    }
  };
}

export function useAddSpecialDay(venueId: string, { form, onSuccess }: UseSpecialDayFormMutationOptions) {
  const queryClient = useQueryClient();
  const showError = useShowSpecialDayError(form);
  return useMutation({
    mutationFn: (request: SpecialDayRequest) => apiPost(specialDaysPath(venueId), request, specialDaySchema),
    onSuccess: (added) => {
      putInSpecialDays(queryClient, venueId, added);
      void refetchSpecialDays(queryClient, venueId);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: showError,
  });
}

export function useEditSpecialDay(
  venueId: string,
  specialDayId: string,
  { form, onSuccess }: UseSpecialDayFormMutationOptions,
) {
  const queryClient = useQueryClient();
  const showError = useShowSpecialDayError(form);
  return useMutation({
    mutationFn: (request: SpecialDayRequest) =>
      apiPut(specialDayPath(venueId, specialDayId), request, specialDaySchema),
    onSuccess: (edited) => {
      putInSpecialDays(queryClient, venueId, edited);
      void refetchSpecialDays(queryClient, venueId);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: showError,
  });
}

export function useRemoveSpecialDay(venueId: string, specialDayId: string, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(specialDayPath(venueId, specialDayId), z.undefined()),
    onSuccess: () => {
      removeFromSpecialDays(queryClient, venueId, specialDayId);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
