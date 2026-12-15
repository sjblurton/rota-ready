import { errorGroupListSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function errorGroupsQuery(venueId: string | null) {
  return queryOptions({
    queryKey: venueId ? ['operator', 'venues', venueId, 'errors'] : ['operator', 'errors'],
    queryFn: () =>
      apiGet(venueId ? `/api/operator/venues/${venueId}/errors` : '/api/operator/errors', errorGroupListSchema),
    staleTime: 'static',
  });
}
