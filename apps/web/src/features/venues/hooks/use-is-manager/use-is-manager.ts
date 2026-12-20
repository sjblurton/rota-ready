import { memberRole } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useIsManager(isLoggedIn: boolean): boolean {
  const { data: venues } = useQuery({ ...myVenuesQuery, enabled: isLoggedIn });
  return venues?.some((venue) => venue.memberRole === memberRole.manager) ?? false;
}
