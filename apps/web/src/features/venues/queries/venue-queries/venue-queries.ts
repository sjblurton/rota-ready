import { localDateOf, venueListSchema, venueSchema } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '@/lib/api/api';

export const myVenuesQuery = queryOptions({
  queryKey: ['venues'],
  queryFn: () => apiGet('/api/venues', venueListSchema),
  staleTime: 'static',
});

export function venueQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId],
    queryFn: () => apiGet(`/api/venues/${venueId}`, venueSchema),
    staleTime: 'static',
  });
}

export function useVenueToday(venueId: string): string {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const [today] = useState(() => localDateOf(new Date(), venue.timeZone));
  return today;
}
