import { openingHoursSchema, type OpeningHours, type Weekday } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { departmentPath } from '@/features/departments/queries/department-queries/department-queries';
import { apiGet } from '@/lib/api/api';

export interface DepartmentRef {
  venueId: string;
  departmentId: string;
}

export function openingHoursPath({ venueId, departmentId }: DepartmentRef) {
  return `${departmentPath(venueId, departmentId)}/opening-hours`;
}

export function openingHoursQuery(department: DepartmentRef) {
  return queryOptions({
    queryKey: ['venues', department.venueId, 'departments', department.departmentId, 'opening-hours'],
    queryFn: () => apiGet(openingHoursPath(department), openingHoursSchema),
    staleTime: 'static',
  });
}

export function useOpeningDay(department: DepartmentRef, weekday: Weekday): OpeningHours['days'][number] {
  const { data } = useSuspenseQuery(openingHoursQuery(department));
  return data.days.find((day) => day.weekday === weekday) ?? { weekday, periods: [] };
}
