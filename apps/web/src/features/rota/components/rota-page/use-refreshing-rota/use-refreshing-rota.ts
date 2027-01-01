import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { pollingRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useFetchUnknownAgain } from '../use-fetch-unknown-again/use-fetch-unknown-again';

export function useRefreshingRota(rotaRef: RotaRef) {
  const { data: rota } = useSuspenseQuery(pollingRotaQuery(rotaRef));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const known = new Set(staffMembers.map(({ id }) => id));
  useFetchUnknownAgain({
    venueId: rotaRef.venueId,
    staffMemberIds:
      rota.status === rotaStatus.draft
        ? rota.rows.map(({ staffMemberId }) => staffMemberId).filter((id) => !known.has(id))
        : [],
    departmentIds: [],
  });
  return rota;
}
