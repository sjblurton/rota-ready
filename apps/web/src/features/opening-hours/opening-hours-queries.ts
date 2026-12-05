import {
  DEFAULT_CLOSE_DOWN_MINUTES,
  openingHoursSchema,
  type OpeningHours,
  type VenueClose,
  type Weekday,
} from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { departmentPath, departmentsQuery } from '@/features/departments/department-queries';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { venueQuery } from '@/features/venues/venue-queries';
import { apiGet } from '@/lib/api';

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

export function useVenueClose(venueId: string): VenueClose {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [first] = departments;
  const { data: openingHours } = useSuspenseQuery(
    openingHoursQuery({ venueId, departmentId: first?.id ?? '' }),
  );
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  return {
    timeZone: venue.timeZone,
    closeDownMinutes: first?.closeDownMinutes ?? DEFAULT_CLOSE_DOWN_MINUTES,
    periods: openingHours.days.flatMap(({ weekday, periods }) =>
      periods.map((period) => ({ weekday, ...period })),
    ),
    specialDays,
  };
}
