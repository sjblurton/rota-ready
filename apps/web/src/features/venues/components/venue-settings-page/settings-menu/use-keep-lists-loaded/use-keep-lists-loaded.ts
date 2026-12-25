import { useQueries, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  shiftNeedsQuery,
  useVenueHasShiftNeeds,
} from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

function useKeepShiftNeedsLoaded(venueId: string) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hasShiftNeeds = useVenueHasShiftNeeds(venueId);
  const shown = hasShiftNeeds ? departments : [];
  useQueries({ queries: shown.map(({ id }) => shiftNeedsQuery({ venueId, departmentId: id })) });
}

export function useKeepListsLoaded(venueId: string) {
  useKeepShiftNeedsLoaded(venueId);
  useQuery(staffMembersQuery(venueId));
}
