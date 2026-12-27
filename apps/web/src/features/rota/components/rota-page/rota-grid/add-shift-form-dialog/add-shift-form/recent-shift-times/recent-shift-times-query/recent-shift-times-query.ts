import { recentShiftTimesSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { allRotasKey, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

const JUST_FETCHED_MS = 2000;

export type RecentShiftTimesRef = Pick<RotaRef, 'venueId' | 'departmentId'> & { staffMemberId: string };

export function recentShiftTimesQuery({ venueId, departmentId, staffMemberId }: RecentShiftTimesRef) {
  return queryOptions({
    queryKey: [...allRotasKey(venueId), 'recent-shift-times', departmentId, staffMemberId],
    queryFn: () =>
      apiGet(
        `/api/venues/${venueId}/departments/${departmentId}/staff-members/${staffMemberId}/recent-shift-times`,
        recentShiftTimesSchema,
      ),
    staleTime: JUST_FETCHED_MS,
    retry: retryUnlessNotFound,
  });
}
