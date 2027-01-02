import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

export function useIsDepartmentNamed(venueId: string) {
  const isManager = useIsManagerOf(venueId);
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  return isManager || departments.length > 1;
}
