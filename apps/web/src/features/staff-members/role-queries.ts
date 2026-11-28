import { byRoleName, roleListSchema, type Role } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

export function rolesPath(venueId: string) {
  return `/api/venues/${venueId}/roles`;
}

export function rolesQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'roles'],
    queryFn: () => apiGet(rolesPath(venueId), roleListSchema),
    staleTime: 'static',
  });
}

export function addToRoles(queryClient: QueryClient, venueId: string, role: Role) {
  queryClient.setQueryData(rolesQuery(venueId).queryKey, (current = []) =>
    [...current, role].sort(byRoleName),
  );
}
