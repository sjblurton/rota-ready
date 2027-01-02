import { rotaStatus, type Rota } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { pollingRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useFetchUnknownAgain } from '../use-fetch-unknown-again/use-fetch-unknown-again';

function namedOn({ status, rows, shifts, removedShifts }: Rota, isManager: boolean) {
  if (isManager) {
    return [...rows, ...shifts, ...removedShifts];
  }
  return status === rotaStatus.draft ? rows : [];
}

export function useRefreshingRota(rotaRef: RotaRef) {
  const { data: rota } = useSuspenseQuery(pollingRotaQuery(rotaRef));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const isManager = useIsManagerOf(rotaRef.venueId);
  const known = new Set(staffMembers.map(({ id }) => id));
  useFetchUnknownAgain({
    venueId: rotaRef.venueId,
    staffMemberIds: namedOn(rota, isManager)
      .map(({ staffMemberId }) => staffMemberId)
      .filter((id) => !known.has(id)),
    departmentIds: [],
  });
  return rota;
}
