import {
  apiErrorCode,
  specialDaySchema,
  validationMessage,
  type SpecialDayForm,
  type SpecialDayRequest,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  putInSpecialDays,
  refetchSpecialDays,
  removeFromSpecialDays,
  specialDayPath,
  specialDaysPath,
  type SpecialDayRef,
} from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiDelete, apiPost, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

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

function specialDayMutationKey(venueId: string) {
  return ['special-day-change', venueId];
}

export function useIsSavingSpecialDay(venueId: string) {
  return useIsMutating({ mutationKey: specialDayMutationKey(venueId) }) > 0;
}

function useShowSpecialDayError(form: SpecialDayFormReturn) {
  const { t } = useTranslation();
  return (error: Error) => {
    const dateMessage = dateMessages.find(({ code }) => hasErrorCode(error, code));
    if (dateMessage) {
      form.setError('date', { message: dateMessage.message });
    } else {
      toastApiError(t, error);
    }
  };
}

export function useAddSpecialDay(venueId: string, { form, onSuccess }: UseSpecialDayFormMutationOptions) {
  const queryClient = useQueryClient();
  const showError = useShowSpecialDayError(form);
  return useMutation({
    mutationKey: specialDayMutationKey(venueId),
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
  { venueId, specialDayId }: SpecialDayRef,
  { form, onSuccess }: UseSpecialDayFormMutationOptions,
) {
  const queryClient = useQueryClient();
  const showError = useShowSpecialDayError(form);
  return useMutation({
    mutationKey: specialDayMutationKey(venueId),
    mutationFn: (request: SpecialDayRequest) =>
      apiPut(specialDayPath({ venueId, specialDayId }), request, specialDaySchema),
    onSuccess: (edited) => {
      putInSpecialDays(queryClient, venueId, edited);
      void refetchSpecialDays(queryClient, venueId);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: showError,
  });
}

type UseRemoveSpecialDayArguments = { onSuccess: () => void; showsErrorToast: boolean };

export function useRemoveSpecialDay(
  { venueId, specialDayId }: SpecialDayRef,
  { onSuccess, showsErrorToast }: UseRemoveSpecialDayArguments,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: specialDayMutationKey(venueId),
    mutationFn: () => apiDelete(specialDayPath({ venueId, specialDayId }), z.undefined()),
    onSuccess: () => {
      removeFromSpecialDays(queryClient, { venueId, specialDayId });
      void refetchSpecialDays(queryClient, venueId);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: (error) => {
      if (showsErrorToast) {
        toastApiError(t, error);
      }
    },
  });
}
