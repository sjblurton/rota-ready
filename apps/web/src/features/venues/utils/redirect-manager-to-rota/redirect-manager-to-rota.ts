import { memberRole } from '@rota-ready/shared';
import { redirect } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { myVenuesQuery, venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

function redirectToRota(venueId: string) {
  return redirect({ to: '/venues/$venueId/rota', params: { venueId } });
}

function roleKnownWithoutAsking(queryClient: QueryClient, venueId: string) {
  const venue = queryClient.getQueryData(venueQuery(venueId).queryKey);
  const listed = queryClient.getQueryData(myVenuesQuery.queryKey)?.find(({ id }) => id === venueId);
  return (venue ?? listed)?.memberRole;
}

export async function loadForOwnerOnly<Data>(queryClient: QueryClient, venueId: string, load: () => Promise<Data>) {
  if (roleKnownWithoutAsking(queryClient, venueId) === memberRole.manager) {
    throw redirectToRota(venueId);
  }
  const loading = load();
  loading.catch(() => undefined);
  const venue = await queryClient.query(venueQuery(venueId));
  if (venue.memberRole === memberRole.manager) {
    throw redirectToRota(venueId);
  }
  return loading;
}
