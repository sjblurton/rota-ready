import { daysWorkedSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export interface DaysWorkedRef {
  venueId: string;
  staffMemberId: string;
  weekStart: string;
}

export function daysWorkedQuery({ venueId, staffMemberId, weekStart }: DaysWorkedRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'staff-members', staffMemberId, 'days-worked', weekStart],
    queryFn: () =>
      apiGet(`/api/venues/${venueId}/staff-members/${staffMemberId}/days-worked/${weekStart}`, daysWorkedSchema),
    retry: false,
  });
}
