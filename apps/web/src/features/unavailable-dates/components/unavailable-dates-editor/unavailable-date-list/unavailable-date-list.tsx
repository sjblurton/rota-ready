import type { StaffMember } from '@rota-ready/shared';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useFocusAfterRemoving } from '@/lib/use-focus-after-removing/use-focus-after-removing';
import { UnavailableDateRow } from './unavailable-date-row/unavailable-date-row';

interface UnavailableDateListProps {
  venueId: string;
  staffMember: StaffMember;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function UnavailableDateList({ venueId, staffMember, headingRef }: UnavailableDateListProps) {
  const { t } = useTranslation();
  const unavailableDates = useUnavailableDatesOf({ venueId, staffMemberId: staffMember.id });
  const { buttonRef, focusAfterRemoving } = useFocusAfterRemoving(unavailableDates, headingRef);

  if (unavailableDates.length === 0) {
    return null;
  }
  return (
    <ItemGroup aria-label={t('unavailableDates.listLabel', { name: staffMember.name })} layout="cards">
      {unavailableDates.map((unavailableDate) => (
        <UnavailableDateRow
          key={unavailableDate.id}
          venueId={venueId}
          unavailableDate={unavailableDate}
          removeRef={buttonRef(unavailableDate.id)}
          onRemoved={() => focusAfterRemoving(unavailableDate.id)}
        />
      ))}
    </ItemGroup>
  );
}
