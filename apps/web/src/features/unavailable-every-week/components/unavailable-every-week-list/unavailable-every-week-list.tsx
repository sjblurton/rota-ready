import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { UnavailableEveryWeekRow } from './unavailable-every-week-row/unavailable-every-week-row';

interface UnavailableEveryWeekListProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekList({ venueId, staffMember }: UnavailableEveryWeekListProps) {
  const { t } = useTranslation();
  const entries = useUnavailableEveryWeekOf({ venueId, staffMemberId: staffMember.id });

  if (entries.length === 0) {
    return null;
  }
  return (
    <ItemGroup aria-label={t('unavailableEveryWeek.listLabel', { name: staffMember.name })} layout="cards">
      {entries.map((entry) => (
        <UnavailableEveryWeekRow key={entry.id} venueId={venueId} entry={entry} />
      ))}
    </ItemGroup>
  );
}
