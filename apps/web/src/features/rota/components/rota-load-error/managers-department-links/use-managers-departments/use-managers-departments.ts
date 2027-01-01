import { memberRole } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useManagersDepartments(venueId: string) {
  const { data: venue } = useQuery(venueQuery(venueId));
  const { data: departments = [] } = useQuery(departmentsQuery(venueId));
  return venue?.memberRole === memberRole.manager ? departments : [];
}
