import { comparisonSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiGet } from '@/lib/api/api';

export function comparisonQuery({ venueId, departmentId, weekStart }: RotaRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'comparison', departmentId, weekStart],
    queryFn: () =>
      apiGet(`/api/venues/${venueId}/departments/${departmentId}/comparisons/${weekStart}`, comparisonSchema),
    gcTime: 0,
    retry: false,
  });
}
