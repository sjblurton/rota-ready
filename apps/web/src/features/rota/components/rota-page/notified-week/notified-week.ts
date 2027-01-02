import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsDepartmentNamed } from '@/features/rota/hooks/use-is-department-named/use-is-department-named';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const rotaNews = { published: 'published', updated: 'updated' } as const;

export interface NotifiedWeek {
  news: keyof typeof rotaNews;
  venueName: string;
  departmentName?: string | undefined;
  weekStart: string;
}

export function useNotifiedWeek(
  { venueId, departmentId, weekStart }: RotaRef,
  news: NotifiedWeek['news'],
): NotifiedWeek {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const isDepartmentNamed = useIsDepartmentNamed(venueId);
  const department = isDepartmentNamed ? departments.find(({ id }) => id === departmentId) : undefined;

  return { news, venueName: venue.name, departmentName: department?.name, weekStart };
}
