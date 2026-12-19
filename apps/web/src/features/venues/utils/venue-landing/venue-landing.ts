import { apiErrorCode, type Venue } from '@rota-ready/shared';
import type { QueryClient } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { hasErrorCode } from '@/lib/api/api';

export function landingAfterCreatingVenue(venueId: string) {
  return { to: '/venues/$venueId', params: { venueId } } as const;
}

async function landingForManager(queryClient: QueryClient, venueId: string) {
  const departments = await queryClient.query(departmentsQuery(venueId)).catch((error: unknown) => {
    if (hasErrorCode(error, apiErrorCode.not_found)) return [];
    throw error;
  });
  if (departments.length === 0) return { to: '/ask-the-owner' } as const;
  return { to: '/venues/$venueId/rota', params: { venueId } } as const;
}

export async function landingForVenue(queryClient: QueryClient, venue: Pick<Venue, 'id' | 'memberRole'>) {
  if (venue.memberRole === 'manager') return landingForManager(queryClient, venue.id);
  const staffMembers = await queryClient.query(staffMembersQuery(venue.id)).catch(() => []);
  if (staffMembers.length === 0) return landingAfterCreatingVenue(venue.id);
  return { to: '/venues/$venueId/rota', params: { venueId: venue.id } } as const;
}

export async function landingAfterAccessLost(queryClient: QueryClient, venueId: string) {
  const venues = await queryClient.query({ ...myVenuesQuery, staleTime: 0 });
  const departments = await queryClient
    .query({ ...departmentsQuery(venueId), staleTime: 0 })
    .catch((error: unknown) => {
      if (hasErrorCode(error, apiErrorCode.not_found)) return [];
      throw error;
    });
  queryClient.setQueryData(departmentsQuery(venueId).queryKey, departments);
  const venue = venues.find(({ id }) => id === venueId);
  return venue ? landingForVenue(queryClient, venue) : ({ to: '/onboarding' } as const);
}

export async function landingIfAccessWasLost(queryClient: QueryClient, venueId: string, departmentId: string) {
  const listedBefore = queryClient.getQueryData(departmentsQuery(venueId).queryKey) ?? [];
  const landing = await landingAfterAccessLost(queryClient, venueId);
  const listedNow = queryClient.getQueryData(departmentsQuery(venueId).queryKey) ?? [];
  const wasListed = listedBefore.some(({ id }) => id === departmentId);
  const isListed = listedNow.some(({ id }) => id === departmentId);
  return wasListed && !isListed ? landing : null;
}
