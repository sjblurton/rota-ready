import { recentShiftTimesSchema } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

const JUST_FETCHED_MS = 2000;

export interface RecentShiftTimesRef {
  venueId: string;
  departmentId: string;
  staffMemberId: string;
}

function allRecentShiftTimesKey(venueId: string) {
  return ['venues', venueId, 'recent-shift-times'] as const;
}

export function refreshRecentShiftTimes(queryClient: QueryClient, venueId: string) {
  void queryClient.invalidateQueries({ queryKey: allRecentShiftTimesKey(venueId) });
}

export function recentShiftTimesQuery({ venueId, departmentId, staffMemberId }: RecentShiftTimesRef) {
  return queryOptions({
    queryKey: [...allRecentShiftTimesKey(venueId), departmentId, staffMemberId],
    queryFn: () =>
      apiGet(
        `/api/venues/${venueId}/departments/${departmentId}/staff-members/${staffMemberId}/recent-shift-times`,
        recentShiftTimesSchema,
      ),
    staleTime: JUST_FETCHED_MS,
    retry: retryUnlessNotFound,
  });
}
