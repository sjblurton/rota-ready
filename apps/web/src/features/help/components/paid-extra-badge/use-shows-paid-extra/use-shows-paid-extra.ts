import { planIncludes, type Feature } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useShowsPaidExtra(isLoggedIn: boolean, wanted: Feature): boolean {
  const { data: venues, isPending } = useQuery({ ...myVenuesQuery, enabled: isLoggedIn });
  if (!isLoggedIn) {
    return true;
  }
  if (!venues) {
    return !isPending;
  }
  return venues.every((venue) => !planIncludes(venue.plan, wanted));
}
