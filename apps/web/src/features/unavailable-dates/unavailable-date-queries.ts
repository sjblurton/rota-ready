import { byFirstDate, localDateOf, unavailableDateListSchema, type UnavailableDate } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { staffMemberPath } from '@/features/staff-members/staff-member-queries';
import { venueQuery } from '@/features/venues/venue-queries';
import { apiGet } from '@/lib/api';

export function unavailableDatesQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'unavailable-dates'],
    queryFn: () => apiGet(`/api/venues/${venueId}/unavailable-dates`, unavailableDateListSchema),
    staleTime: 'static',
  });
}

export function staffMemberUnavailableDatesPath(venueId: string, staffMemberId: string) {
  return `${staffMemberPath(venueId, staffMemberId)}/unavailable-dates`;
}

export function putInUnavailableDates(queryClient: QueryClient, venueId: string, added: UnavailableDate) {
  queryClient.setQueryData(unavailableDatesQuery(venueId).queryKey, (current = []) =>
    [...current, added].sort(byFirstDate),
  );
}

export function removeFromUnavailableDates(queryClient: QueryClient, venueId: string, unavailableDateId: string) {
  queryClient.setQueryData(unavailableDatesQuery(venueId).queryKey, (current) =>
    current?.filter((unavailableDate) => unavailableDate.id !== unavailableDateId),
  );
}

export function useUnavailableDatesOf(venueId: string, staffMemberId: string): UnavailableDate[] {
  const { data: unavailableDates } = useSuspenseQuery(unavailableDatesQuery(venueId));
  return unavailableDates.filter((unavailableDate) => unavailableDate.staffMemberId === staffMemberId);
}

export function useNotEndedUnavailableDatesOf(venueId: string, staffMemberId: string): UnavailableDate[] {
  const unavailableDates = useUnavailableDatesOf(venueId, staffMemberId);
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const [today] = useState(() => localDateOf(new Date(), venue.timeZone));
  return unavailableDates.filter(({ lastDate }) => lastDate >= today);
}
