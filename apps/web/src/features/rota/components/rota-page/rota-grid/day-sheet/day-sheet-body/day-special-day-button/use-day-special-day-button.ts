import { specialDayOn, type RotaSpecialDay, type SpecialDay } from '@rota-ready/shared';
import { useQueries, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useContext } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DaySheetHeadingContext } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';

type UseDaySpecialDayButtonArguments = { rotaRef: RotaRef; today: string; date: string };

function useBankHolidayOn(rotaRef: RotaRef, date: string) {
  const { bankHolidays } = useRotaWeek(rotaRef);
  return bankHolidays.find((bankHoliday) => bankHoliday.date === date) ?? null;
}

function useSpecialDaysOnceTheFormCanOpen(venueId: string, isOffered: boolean) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: specialDays } = useQuery({ ...specialDaysQuery(venueId), enabled: isOffered });
  const openingHours = useQueries({
    queries: (isOffered ? departments : []).map(({ id }) => openingHoursQuery({ venueId, departmentId: id })),
  });
  return openingHours.every(({ data }) => data) ? specialDays : undefined;
}

type IsAlreadySpecialDayArguments = { date: string; rotaSpecialDays: RotaSpecialDay[]; specialDays: SpecialDay[] };

function isAlreadySpecialDay({ date, rotaSpecialDays, specialDays }: IsAlreadySpecialDayArguments) {
  return rotaSpecialDays.some((specialDay) => specialDay.date === date) || !!specialDayOn(date, specialDays);
}

function useFocusWhenButtonGone(rotaRef: RotaRef, date: string) {
  const queryClient = useQueryClient();
  const headingRef = useContext(DaySheetHeadingContext);

  return function focusWhenButtonGone(event: Event) {
    const isGone = isAlreadySpecialDay({
      date,
      rotaSpecialDays: queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.specialDays ?? [],
      specialDays: queryClient.getQueryData(specialDaysQuery(rotaRef.venueId).queryKey) ?? [],
    });
    if (!isGone) {
      return;
    }
    event.preventDefault();
    headingRef?.current?.focus();
  };
}

export function useDaySpecialDayButton({ rotaRef, today, date }: UseDaySpecialDayButtonArguments) {
  const isOffered = date >= today;
  const bankHoliday = useBankHolidayOn(rotaRef, date);
  const specialDays = useSpecialDaysOnceTheFormCanOpen(rotaRef.venueId, isOffered);
  const { specialDays: rotaSpecialDays } = useRotaWeek(rotaRef);
  const focusWhenButtonGone = useFocusWhenButtonGone(rotaRef, date);

  return {
    canOpen: isOffered && specialDays !== undefined,
    bankHoliday,
    isSpecialDay: isAlreadySpecialDay({ date, rotaSpecialDays, specialDays: specialDays ?? [] }),
    focusWhenButtonGone,
  };
}
