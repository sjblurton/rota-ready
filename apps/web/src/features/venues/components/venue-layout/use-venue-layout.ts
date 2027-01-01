import { memberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useMatchRoute } from '@tanstack/react-router';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const venueTab = { rota: 'rota', settings: 'settings', staff: 'staff' } as const;

export function useVenueLayout(venueId: string) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const matchRoute = useMatchRoute();
  if (venue.memberRole === memberRole.manager) {
    return { openTab: null };
  }
  if (matchRoute({ to: '/venues/$venueId/rota', params: { venueId }, fuzzy: true })) {
    return { openTab: venueTab.rota };
  }
  if (matchRoute({ to: '/venues/$venueId/staff', params: { venueId } })) {
    return { openTab: venueTab.staff };
  }
  return { openTab: venueTab.settings };
}
