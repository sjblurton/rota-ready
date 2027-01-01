import { useSuspenseQuery } from '@tanstack/react-query';
import { refreshingRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsShiftFormOpen } from '@/features/rota/queries/shift-forms-queries/shift-forms-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useFetchUnknownAgain } from '../use-fetch-unknown-again/use-fetch-unknown-again';

export function useRefreshingRota(rotaRef: RotaRef) {
  const isPaused = useIsShiftFormOpen();
  const { data: rota } = useSuspenseQuery(refreshingRotaQuery(rotaRef, { isPaused }));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const known = new Set(staffMembers.map(({ id }) => id));
  useFetchUnknownAgain({
    venueId: rotaRef.venueId,
    staffMemberIds: rota.rows.map(({ staffMemberId }) => staffMemberId).filter((id) => !known.has(id)),
    departmentIds: [],
  });
  return rota;
}
