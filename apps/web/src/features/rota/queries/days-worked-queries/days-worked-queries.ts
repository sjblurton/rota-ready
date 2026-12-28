import { departmentDaysWorkedSchema } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export interface DaysWorkedRef {
  venueId: string;
  departmentId: string;
  staffMemberId: string;
  weekStart: string;
}

function allDaysWorkedKey(venueId: string) {
  return ['venues', venueId, 'days-worked'] as const;
}

export function refreshDaysWorked(queryClient: QueryClient, venueId: string) {
  void queryClient.invalidateQueries({ queryKey: allDaysWorkedKey(venueId) });
}

export function daysWorkedQuery({ venueId, departmentId, staffMemberId, weekStart }: DaysWorkedRef) {
  return queryOptions({
    queryKey: [...allDaysWorkedKey(venueId), departmentId, staffMemberId, weekStart],
    queryFn: () =>
      apiGet(
        `/api/venues/${venueId}/departments/${departmentId}/staff-members/${staffMemberId}/days-worked/${weekStart}`,
        departmentDaysWorkedSchema,
      ),
    retry: false,
  });
}
