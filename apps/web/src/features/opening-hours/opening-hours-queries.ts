import {
  openingHoursSchema,
  type OpeningHours,
  type VenueClose,
  type Weekday,
} from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { venueQuery } from '@/features/venues/venue-queries';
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

export function useVenueClose(venueId: string): VenueClose {
  const { data: openingHours } = useSuspenseQuery(openingHoursQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  return {
    timeZone: venue.timeZone,
    closeDownMinutes: venue.closeDownMinutes,
    periods: openingHours.days.flatMap(({ weekday, periods }) =>
      periods.map((period) => ({ weekday, ...period })),
    ),
    specialDays,
  };
}
