import { specialDayOn } from '@rota-ready/shared';
import { useQueries, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useContext } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DaySheetHeadingContext } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

type UseDayBankHolidayButtonArguments = { rotaRef: RotaRef; today: string; date: string };

function useOfferedBankHoliday({ rotaRef, today, date }: UseDayBankHolidayButtonArguments) {
  const isPhone = usePhoneLayout();
  const { bankHolidays } = useRotaWeek(rotaRef);
  if (!isPhone || date < today) {
    return undefined;
  }
  return bankHolidays.find((bankHoliday) => bankHoliday.date === date);
}

function useSpecialDaysOnceTheFormCanOpen(venueId: string, isOffered: boolean) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: specialDays } = useQuery({ ...specialDaysQuery(venueId), enabled: isOffered });
  const openingHours = useQueries({
    queries: (isOffered ? departments : []).map(({ id }) => openingHoursQuery({ venueId, departmentId: id })),
  });
  return openingHours.every(({ data }) => data) ? specialDays : undefined;
}

function useFocusAfterSave(venueId: string, date: string) {
  const queryClient = useQueryClient();
  const headingRef = useContext(DaySheetHeadingContext);

  return function focusAfterSave(event: Event) {
    const specialDays = queryClient.getQueryData(specialDaysQuery(venueId).queryKey) ?? [];
    if (!specialDayOn(date, specialDays)) {
      return;
    }
    event.preventDefault();
    headingRef?.current?.focus();
  };
}

function useIsOnTheRota(rotaRef: RotaRef, date: string) {
  const { specialDays } = useRotaWeek(rotaRef);
  return specialDays.some((specialDay) => specialDay.date === date);
}

export function useDayBankHolidayButton({ rotaRef, today, date }: UseDayBankHolidayButtonArguments) {
  const bankHoliday = useOfferedBankHoliday({ rotaRef, today, date });
  const specialDays = useSpecialDaysOnceTheFormCanOpen(rotaRef.venueId, bankHoliday !== undefined);
  const isOnTheRota = useIsOnTheRota(rotaRef, date);
  const focusAfterSave = useFocusAfterSave(rotaRef.venueId, date);

  return {
    bankHoliday: specialDays && bankHoliday,
    isSpecialDay: isOnTheRota || (!!specialDays && !!specialDayOn(date, specialDays)),
    focusAfterSave,
  };
}
