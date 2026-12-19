import { memberRole } from '@rota-ready/shared';
import { redirect } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export async function redirectManagerToRota(queryClient: QueryClient, venueId: string) {
  const venue = await queryClient.query(venueQuery(venueId));
  if (venue.memberRole === memberRole.manager) throw redirect({ to: '/venues/$venueId/rota', params: { venueId } });
}
