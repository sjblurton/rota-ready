import { publishedWeekSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function publishedWeekQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'published-week'],
    queryFn: () => apiGet(`/api/venues/${venueId}/published-week`, publishedWeekSchema),
    staleTime: (query) => (query.state.data?.hasPublishedWeek ? 'static' : 0),
  });
}
