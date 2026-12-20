import { specialDayListSchema, type SpecialDay } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

function bySpecialDayDate(a: SpecialDay, b: SpecialDay): number {
  return a.date.localeCompare(b.date);
}

export function specialDaysPath(venueId: string) {
  return `/api/venues/${venueId}/special-days`;
}

export type SpecialDayRef = { venueId: string; specialDayId: string };

export function specialDayPath({ venueId, specialDayId }: SpecialDayRef) {
  return `${specialDaysPath(venueId)}/${specialDayId}`;
}

export function specialDaysQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'special-days'],
    queryFn: () => apiGet(specialDaysPath(venueId), specialDayListSchema),
    staleTime: 'static',
  });
}

export function putInSpecialDays(queryClient: QueryClient, venueId: string, saved: SpecialDay) {
  queryClient.setQueryData(specialDaysQuery(venueId).queryKey, (current = []) =>
    [...current.filter((specialDay) => specialDay.id !== saved.id), saved].toSorted(bySpecialDayDate),
  );
}

export function refetchSpecialDays(queryClient: QueryClient, venueId: string) {
  return queryClient.refetchQueries({ queryKey: specialDaysQuery(venueId).queryKey, exact: true });
}

export function removeFromSpecialDays(queryClient: QueryClient, { venueId, specialDayId }: SpecialDayRef) {
  queryClient.setQueryData(specialDaysQuery(venueId).queryKey, (current) =>
    current?.filter((specialDay) => specialDay.id !== specialDayId),
  );
}
