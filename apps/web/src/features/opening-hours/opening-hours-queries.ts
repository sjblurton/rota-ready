import { openingHoursSchema, type OpeningHours, type Weekday } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

export function openingHoursPath(venueId: string) {
  return `/api/venues/${venueId}/opening-hours`;
}

export function openingHoursQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'opening-hours'],
    queryFn: () => apiGet(openingHoursPath(venueId), openingHoursSchema),
    staleTime: 'static',
  });
}

export function useOpeningDay(venueId: string, weekday: Weekday): OpeningHours['days'][number] {
  const { data } = useSuspenseQuery(openingHoursQuery(venueId));
  return data.days.find((day) => day.weekday === weekday) ?? { weekday, periods: [] };
}
