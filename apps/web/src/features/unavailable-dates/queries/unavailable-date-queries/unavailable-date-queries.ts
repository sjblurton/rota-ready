import { byFirstDate, unavailableDateListSchema, type UnavailableDate } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import {
  staffMemberPath,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useVenueToday } from '@/features/venues/queries/venue-queries/venue-queries';
import { apiGet } from '@/lib/api/api';

export function unavailableDatesQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'unavailable-dates'],
    queryFn: () => apiGet(`/api/venues/${venueId}/unavailable-dates`, unavailableDateListSchema),
    staleTime: 'static',
  });
}

export function staffMemberUnavailableDatesPath({ venueId, staffMemberId }: StaffMemberRef) {
  return `${staffMemberPath({ venueId, staffMemberId })}/unavailable-dates`;
}

export function putInUnavailableDates(queryClient: QueryClient, venueId: string, added: UnavailableDate) {
  queryClient.setQueryData(unavailableDatesQuery(venueId).queryKey, (current = []) =>
    [...current, added].toSorted(byFirstDate),
  );
}

type UnavailableDateRef = { venueId: string; unavailableDateId: string };

export function removeFromUnavailableDates(
  queryClient: QueryClient,
  { venueId, unavailableDateId }: UnavailableDateRef,
) {
  queryClient.setQueryData(unavailableDatesQuery(venueId).queryKey, (current) =>
    current?.filter((unavailableDate) => unavailableDate.id !== unavailableDateId),
  );
}

export function useUnavailableDatesOf({ venueId, staffMemberId }: StaffMemberRef): UnavailableDate[] {
  const { data: unavailableDates } = useSuspenseQuery(unavailableDatesQuery(venueId));
  return unavailableDates.filter((unavailableDate) => unavailableDate.staffMemberId === staffMemberId);
}

export function useNotEndedUnavailableDatesOf({ venueId, staffMemberId }: StaffMemberRef): UnavailableDate[] {
  const unavailableDates = useUnavailableDatesOf({ venueId, staffMemberId });
  const today = useVenueToday(venueId);
  return unavailableDates.filter(({ lastDate }) => lastDate >= today);
}
