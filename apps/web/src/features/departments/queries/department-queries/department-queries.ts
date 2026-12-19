import { departmentListSchema, type Department, type NewDepartment } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

export function departmentsPath(venueId: string) {
  return `/api/venues/${venueId}/departments`;
}

export function departmentPath(venueId: string, departmentId: string) {
  return `${departmentsPath(venueId)}/${departmentId}`;
}

export function departmentsQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'departments'],
    queryFn: () => apiGet(departmentsPath(venueId), departmentListSchema),
    staleTime: 'static',
  });
}

export function refreshingDepartmentsQuery(venueId: string) {
  return queryOptions({
    ...departmentsQuery(venueId),
    staleTime: 2_000,
    refetchInterval: 30_000,
    retry: retryUnlessNotFound,
  });
}

export function addToDepartments(
  queryClient: QueryClient,
  {
    venueId,
    added,
    request: { currentDepartmentName },
  }: { venueId: string; added: Department; request: NewDepartment },
) {
  queryClient.setQueryData(departmentsQuery(venueId).queryKey, (current = []) => [
    ...current.map((department) =>
      currentDepartmentName === undefined ? department : { ...department, name: currentDepartmentName },
    ),
    added,
  ]);
}

export function replaceDepartment(queryClient: QueryClient, venueId: string, renamed: Department) {
  queryClient.setQueryData(departmentsQuery(venueId).queryKey, (current) =>
    current?.map((department) => (department.id === renamed.id ? renamed : department)),
  );
}

export function removeDepartment(queryClient: QueryClient, venueId: string, departmentId: string) {
  queryClient.setQueryData(departmentsQuery(venueId).queryKey, (current) =>
    current?.filter((department) => department.id !== departmentId),
  );
}
