import { bankHolidaysSchema, type BankHolidayAreaRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  bankHolidaysPath,
  bankHolidaysQuery,
  replaceBankHolidays,
} from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { refetchSpecialDays } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { apiPut } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useSetBankHolidayArea(venueId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `bank-holiday-area-${venueId}` },
    mutationFn: (request: BankHolidayAreaRequest) => apiPut(bankHolidaysPath(venueId), request, bankHolidaysSchema),
    onSuccess: async (bankHolidays) => {
      await queryClient.cancelQueries({ queryKey: bankHolidaysQuery(venueId).queryKey, exact: true });
      replaceBankHolidays(queryClient, venueId, bankHolidays);
      forgetRotas(queryClient, venueId);
      await refetchSpecialDays(queryClient, venueId);
    },
    onError: (error) => toastApiError(t, error),
  });
}
