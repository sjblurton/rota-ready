import { useQueries, useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  shiftNeedsQuery,
  useVenueHasShiftNeeds,
} from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

export function useKeepShiftNeedsLoaded(venueId: string) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hasShiftNeeds = useVenueHasShiftNeeds(venueId);
  const shown = hasShiftNeeds ? departments : [];
  useQueries({ queries: shown.map(({ id }) => shiftNeedsQuery({ venueId, departmentId: id })) });
}
