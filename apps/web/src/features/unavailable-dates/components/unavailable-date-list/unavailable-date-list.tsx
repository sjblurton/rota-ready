import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { UnavailableDateRow } from './unavailable-date-row/unavailable-date-row';

interface UnavailableDateListProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDateList({ venueId, staffMember }: UnavailableDateListProps) {
  const { t } = useTranslation();
  const unavailableDates = useUnavailableDatesOf({ venueId, staffMemberId: staffMember.id });

  if (unavailableDates.length === 0) {
    return null;
  }
  return (
    <ItemGroup aria-label={t('unavailableDates.listLabel', { name: staffMember.name })} className="gap-2">
      {unavailableDates.map((unavailableDate) => (
        <UnavailableDateRow key={unavailableDate.id} venueId={venueId} unavailableDate={unavailableDate} />
      ))}
    </ItemGroup>
  );
}
