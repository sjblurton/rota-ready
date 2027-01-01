import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { hasGridRows, useShownRota, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

type UseRotaRowsNoteArguments = { rotaRef: RotaRef; noRows: string };

export function useRotaRowsNote({ rotaRef, noRows }: UseRotaRowsNoteArguments) {
  const { t } = useTranslation();
  const rota = useShownRota(rotaRef);
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));

  if (staffMembers.length === 0) {
    return t(isManager ? 'rota.noStaffAsManager' : 'rota.noStaff');
  }
  if (hasGridRows(rota)) {
    return null;
  }
  return noRows;
}
