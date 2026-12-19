import { managerListSchema, type DepartmentAccessChoice, type Manager } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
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

export function recordAccess(
  queryClient: QueryClient,
  venueId: string,
  managerId: string,
  { departmentId, level }: { departmentId: string; level: DepartmentAccessChoice },
) {
  queryClient.setQueryData(managersQuery(venueId).queryKey, (current) =>
    current?.map((manager) => (manager.id === managerId ? withAccess(manager, departmentId, level) : manager)),
  );
}

function withAccess(manager: Manager, departmentId: string, level: DepartmentAccessChoice): Manager {
  const others = manager.access.filter((access) => access.departmentId !== departmentId);
  return { ...manager, access: level === 'none' ? others : [...others, { departmentId, level }] };
}

export function forgetManager(queryClient: QueryClient, venueId: string, managerId: string) {
  queryClient.setQueryData(managersQuery(venueId).queryKey, (current) =>
    current?.filter((manager) => manager.id !== managerId),
  );
}
