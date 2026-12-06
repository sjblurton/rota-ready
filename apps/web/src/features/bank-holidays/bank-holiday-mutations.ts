import { bankHolidaysSchema, type BankHolidayAreaRequest } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { bankHolidaysPath, replaceBankHolidays } from '@/features/bank-holidays/bank-holiday-queries';
import { forgetRotas } from '@/features/rota/rota-queries';
import { refetchSpecialDays } from '@/features/special-days/special-day-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPut } from '@/lib/api';

export function useSetBankHolidayArea(venueId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: BankHolidayAreaRequest) => apiPut(bankHolidaysPath(venueId), request, bankHolidaysSchema),
    onSuccess: (bankHolidays) => {
      replaceBankHolidays(queryClient, venueId, bankHolidays);
      forgetRotas(queryClient, venueId);
      void refetchSpecialDays(queryClient, venueId);
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
