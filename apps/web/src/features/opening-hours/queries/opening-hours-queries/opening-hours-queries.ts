import {
  DEFAULT_CLOSE_DOWN_MINUTES,
  openingHoursSchema,
  specialDayRulesOfDepartment,
  type OpeningHours,
  type DepartmentClose,
  type Weekday,
} from '@rota-ready/shared';
import { queryOptions, useSuspenseQueries, useSuspenseQuery } from '@tanstack/react-query';
import { departmentPath, departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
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

export function useDepartmentCloses(venueId: string): (departmentId: string) => DepartmentClose {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const openingHours = useSuspenseQueries({ queries: openingHoursOfEveryDepartment(venueId, departments) });
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const departmentHours = new Map(
    departments.map((department, index) => [department.id, { department, days: openingHours[index]?.data.days ?? [] }]),
  );
  return (departmentId) => {
    const hours = departmentHours.get(departmentId);
    return {
      timeZone: venue.timeZone,
      closeDownMinutes: hours?.department.closeDownMinutes ?? DEFAULT_CLOSE_DOWN_MINUTES,
      periods: (hours?.days ?? []).flatMap(({ weekday, periods }) => periods.map((period) => ({ weekday, ...period }))),
      specialDays: specialDayRulesOfDepartment(departmentId, specialDays),
    };
  };
}

export function openingHoursOfEveryDepartment(venueId: string, departments: { id: string }[]) {
  return departments.map(({ id }) => openingHoursQuery({ venueId, departmentId: id }));
}
