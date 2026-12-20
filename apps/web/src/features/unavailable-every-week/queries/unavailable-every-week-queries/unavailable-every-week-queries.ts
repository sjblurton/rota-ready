import { byDaysThenTimes, unavailableEveryWeekListSchema, type UnavailableEveryWeek } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import {
  staffMemberPath,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiGet } from '@/lib/api/api';

export function unavailableEveryWeekQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'unavailable-every-week'],
    queryFn: () => apiGet(`/api/venues/${venueId}/unavailable-every-week`, unavailableEveryWeekListSchema),
    staleTime: 'static',
  });
}

export function staffMemberUnavailableEveryWeekPath({ venueId, staffMemberId }: StaffMemberRef) {
  return `${staffMemberPath({ venueId, staffMemberId })}/unavailable-every-week`;
}

export function putInUnavailableEveryWeek(queryClient: QueryClient, venueId: string, added: UnavailableEveryWeek) {
  queryClient.setQueryData(unavailableEveryWeekQuery(venueId).queryKey, (current = []) =>
    [...current, added].toSorted(byDaysThenTimes),
  );
}

type UnavailableEveryWeekRef = { venueId: string; entryId: string };

export function removeFromUnavailableEveryWeek(
  queryClient: QueryClient,
  { venueId, entryId }: UnavailableEveryWeekRef,
) {
  queryClient.setQueryData(unavailableEveryWeekQuery(venueId).queryKey, (current) =>
    current?.filter((entry) => entry.id !== entryId),
  );
}

export function useUnavailableEveryWeekOf({ venueId, staffMemberId }: StaffMemberRef): UnavailableEveryWeek[] {
  const { data: entries } = useSuspenseQuery(unavailableEveryWeekQuery(venueId));
  return entries.filter((entry) => entry.staffMemberId === staffMemberId);
}
