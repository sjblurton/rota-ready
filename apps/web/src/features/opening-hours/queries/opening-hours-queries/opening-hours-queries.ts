import { openingHoursSchema, type OpeningHours, type Weekday } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import {
  departmentPath,
  type DepartmentRef,
} from '@/features/departments/queries/department-queries/department-queries';
import { apiGet } from '@/lib/api/api';

export function openingHoursPath({ venueId, departmentId }: DepartmentRef) {
  return `${departmentPath({ venueId, departmentId })}/opening-hours`;
}

export function openingHoursQuery({ venueId, departmentId }: DepartmentRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'departments', departmentId, 'opening-hours'],
    queryFn: () => apiGet(openingHoursPath({ venueId, departmentId }), openingHoursSchema),
    staleTime: 'static',
  });
}

export function useOpeningDay(department: DepartmentRef, weekday: Weekday): OpeningHours['days'][number] {
  const { data } = useSuspenseQuery(openingHoursQuery(department));
  return data.days.find((day) => day.weekday === weekday) ?? { weekday, periods: [] };
}
