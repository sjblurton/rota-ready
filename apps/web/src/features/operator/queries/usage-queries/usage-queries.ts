import { usageSummarySchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function usageQuery(venueId: string | null) {
  return queryOptions({
    queryKey: venueId ? ['operator', 'venues', venueId, 'usage'] : ['operator', 'usage'],
    queryFn: () =>
      apiGet(venueId ? `/api/operator/venues/${venueId}/usage` : '/api/operator/usage', usageSummarySchema),
    staleTime: 'static',
  });
}
