import { managerListSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function managersPath(venueId: string) {
  return `/api/venues/${venueId}/managers`;
}

export function managerPath(venueId: string, managerId: string) {
  return `${managersPath(venueId)}/${managerId}`;
}

export function managersQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'managers'],
    queryFn: () => apiGet(managersPath(venueId), managerListSchema),
    staleTime: 'static',
  });
}
