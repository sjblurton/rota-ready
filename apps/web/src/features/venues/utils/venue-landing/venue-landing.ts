import type { QueryClient } from '@tanstack/react-query';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function landingAfterCreatingVenue(venueId: string) {
  return { to: '/venues/$venueId', params: { venueId } } as const;
}

export async function landingForVenue(queryClient: QueryClient, venueId: string) {
  const staffMembers = await queryClient.query({ ...staffMembersQuery(venueId), staleTime: 0 });
  if (staffMembers.length === 0) return landingAfterCreatingVenue(venueId);
  return { to: '/venues/$venueId/rota', params: { venueId } } as const;
}
