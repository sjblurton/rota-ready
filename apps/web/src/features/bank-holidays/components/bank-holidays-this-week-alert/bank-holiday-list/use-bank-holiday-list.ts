import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

export function useBankHolidayList(rotaRef: RotaRef) {
  const { bankHolidays } = useRotaWeek(rotaRef);
  const isManager = useIsManagerOf(rotaRef.venueId);

  return { bankHolidays, offersSpecialDay: !isManager };
}
