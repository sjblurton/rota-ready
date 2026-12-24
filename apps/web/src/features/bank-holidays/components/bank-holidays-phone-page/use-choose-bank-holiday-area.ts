import { bankHolidayAreaRequestSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSetBankHolidayArea } from '@/features/bank-holidays/queries/bank-holiday-mutations/bank-holiday-mutations';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';

export function useChooseBankHolidayArea(venueId: string) {
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const save = useSetBankHolidayArea(venueId);

  function chooseArea(area: string) {
    save.mutate(bankHolidayAreaRequestSchema.parse({ area }));
  }

  return {
    upcoming: bankHolidays.upcoming,
    area: save.isPending ? save.variables.area : bankHolidays.area,
    isSaving: save.isPending,
    chooseArea,
  };
}
