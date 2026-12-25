import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { hasGridRows, rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

interface RotaRowsNoteProps {
  rotaRef: RotaRef;
  noRows: string;
}

export function RotaRowsNote({ rotaRef, noRows }: RotaRowsNoteProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));

  if (staffMembers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('rota.noStaff')}</p>;
  }
  if (hasGridRows(rota)) {
    return null;
  }
  return <p className="text-sm text-muted-foreground">{noRows}</p>;
}
