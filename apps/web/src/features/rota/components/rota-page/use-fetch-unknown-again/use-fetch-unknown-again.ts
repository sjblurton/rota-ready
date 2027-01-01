import { useQuery, type Query, type QueryClient } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

const RETRY_MS = 30_000;

type UnknownIds = { venueId: string; staffMemberIds: string[]; departmentIds: string[] };

type ListFetch = { list: string; ids: string[]; venueId: string; fetch: (client: QueryClient) => Promise<unknown> };

function onceForIds({ list, ids, venueId, fetch }: ListFetch) {
  return {
    queryKey: ['venues', venueId, 'unknown-ids', list, [...new Set(ids)].toSorted((a, b) => a.localeCompare(b))],
    queryFn: async ({ client }: { client: QueryClient }) => {
      await fetch(client);
      return null;
    },
    enabled: ids.length > 0,
    staleTime: 'static' as const,
    refetchInterval: ({ state }: Query<null>) => (state.status === 'error' ? RETRY_MS : false),
  };
}

export function useFetchUnknownAgain({ venueId, staffMemberIds, departmentIds }: UnknownIds) {
  useQuery(
    onceForIds({
      list: 'staff-members',
      ids: staffMemberIds,
      venueId,
      fetch: (client) => client.query({ ...staffMembersQuery(venueId), staleTime: 0 }),
    }),
  );
  useQuery(
    onceForIds({
      list: 'departments',
      ids: departmentIds,
      venueId,
      fetch: (client) => client.query({ ...departmentsQuery(venueId), staleTime: 0 }),
    }),
  );
}
