import { memberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useIsManagerOf(venueId: string) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  return venue.memberRole === memberRole.manager;
}
