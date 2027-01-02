import { departmentListSchema, type Department, type NewDepartment } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

export function departmentsPath(venueId: string) {
  return `/api/venues/${venueId}/departments`;
}

function departmentsKey(venueId: string) {
  return ['venues', venueId, 'departments'] as const;
}

export type DepartmentRef = { venueId: string; departmentId: string };

export function departmentPath({ venueId, departmentId }: DepartmentRef) {
  return `${departmentsPath(venueId)}/${departmentId}`;
}

function editableIdsIn(departments: Department[]) {
  return departments
    .filter(({ canEdit }) => canEdit)
    .map(({ id }) => id)
    .join(',');
}

type RefetchWhatDependsOnEditingArguments = { queryClient: QueryClient; venueId: string; listed: Department[] };

async function refetchWhatDependsOnEditing({ queryClient, venueId, listed }: RefetchWhatDependsOnEditingArguments) {
  const before = queryClient.getQueryData<Department[]>(departmentsKey(venueId));
  const editable = editableIdsIn(listed);
  if (!before || !editable || editableIdsIn(before) === editable) {
    return;
  }
  await Promise.all([
    queryClient.query({ ...rolesQuery(venueId), staleTime: 0 }),
    queryClient.query({ ...staffMembersQuery(venueId), staleTime: 0 }),
  ]);
}

export function departmentsQuery(venueId: string) {
  return queryOptions({
    queryKey: departmentsKey(venueId),
    queryFn: async ({ client }) => {
      const listed = await apiGet(departmentsPath(venueId), departmentListSchema);
      await refetchWhatDependsOnEditing({ queryClient: client, venueId, listed });
      return listed;
    },
    staleTime: 'static',
  });
}

export function refreshingDepartmentsQuery(venueId: string) {
  return queryOptions({
    ...departmentsQuery(venueId),
    staleTime: 2000,
    refetchInterval: 30_000,
    retry: retryUnlessNotFound,
  });
}

type AddToDepartmentsArguments = { venueId: string; added: Department; request: NewDepartment };

export function addToDepartments(
  queryClient: QueryClient,
  { venueId, added, request: { currentDepartmentName } }: AddToDepartmentsArguments,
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

export function removeDepartment(queryClient: QueryClient, { venueId, departmentId }: DepartmentRef) {
  queryClient.setQueryData(departmentsQuery(venueId).queryKey, (current) =>
    current?.filter((department) => department.id !== departmentId),
  );
}
