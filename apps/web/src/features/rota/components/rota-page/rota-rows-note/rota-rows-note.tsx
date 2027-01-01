import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { hasGridRows, useShownRota, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

interface RotaRowsNoteProps {
  rotaRef: RotaRef;
  noRows: string;
}

export function RotaRowsNote({ rotaRef, noRows }: RotaRowsNoteProps) {
  const { t } = useTranslation();
  const rota = useShownRota(rotaRef);
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));

  if (staffMembers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t(isManager ? 'rota.noStaffAsManager' : 'rota.noStaff')}</p>;
  }
  if (hasGridRows(rota)) {
    return null;
  }
  return <p className="text-sm text-muted-foreground">{noRows}</p>;
}
