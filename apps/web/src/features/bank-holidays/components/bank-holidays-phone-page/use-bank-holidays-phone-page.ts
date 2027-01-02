import { bankHolidayAreaRequestSchema, type BankHolidays } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useShowMoreBankHolidays } from '@/features/bank-holidays/hooks/use-show-more-bank-holidays/use-show-more-bank-holidays';
import { useSetBankHolidayArea } from '@/features/bank-holidays/queries/bank-holiday-mutations/bank-holiday-mutations';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';

function useChooseBankHolidayArea(venueId: string, bankHolidays: BankHolidays) {
  const save = useSetBankHolidayArea(venueId);

  function chooseArea(area: string) {
    save.mutate(bankHolidayAreaRequestSchema.parse({ area }));
  }

  return {
    area: save.isPending ? save.variables.area : bankHolidays.area,
    isSaving: save.isPending,
    chooseArea,
  };
}

export function useBankHolidaysPhonePage(venueId: string) {
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const chosenArea = useChooseBankHolidayArea(venueId, bankHolidays);
  const list = useShowMoreBankHolidays<HTMLDivElement>(bankHolidays);
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));

  return { ...chosenArea, ...list, specialDays };
}
