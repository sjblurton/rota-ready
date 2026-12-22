import { busyTimesSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { allRotasKey } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMemberPath } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

const JUST_FETCHED_MS = 2000;

export type BusyTimesRef = { venueId: string; staffMemberId: string; date: string };

export function busyTimesQuery({ venueId, staffMemberId, date }: BusyTimesRef) {
  return queryOptions({
    queryKey: [...allRotasKey(venueId), 'busy-times', staffMemberId, date],
    queryFn: () => apiGet(`${staffMemberPath({ venueId, staffMemberId })}/busy-times/${date}`, busyTimesSchema),
    staleTime: JUST_FETCHED_MS,
    retry: retryUnlessNotFound,
  });
}
