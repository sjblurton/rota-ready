import { bankHolidaysSchema, type BankHolidays } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function bankHolidaysPath(venueId: string) {
  return `/api/venues/${venueId}/bank-holidays`;
}

export function bankHolidaysQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'bank-holidays'],
    queryFn: () => apiGet(bankHolidaysPath(venueId), bankHolidaysSchema),
  });
}

export function replaceBankHolidays(queryClient: QueryClient, venueId: string, bankHolidays: BankHolidays) {
  queryClient.setQueryData(bankHolidaysQuery(venueId).queryKey, bankHolidays);
}
