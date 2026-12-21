import { errorGroupDetailSchema, errorGroupListSchema } from '@rota-ready/shared';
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

export function errorGroupQuery(groupId: string) {
  return queryOptions({
    queryKey: ['operator', 'errors', groupId],
    queryFn: () => apiGet(`/api/operator/errors/${groupId}`, errorGroupDetailSchema),
  });
}
