import type { StaffMember } from '@rota-ready/shared';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useFocusAfterRemoving } from '@/lib/use-focus-after-removing/use-focus-after-removing';
import { UnavailableEveryWeekRow } from './unavailable-every-week-row/unavailable-every-week-row';

interface UnavailableEveryWeekListProps {
  venueId: string;
  staffMember: StaffMember;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function UnavailableEveryWeekList({ venueId, staffMember, headingRef }: UnavailableEveryWeekListProps) {
  const { t } = useTranslation();
  const entries = useUnavailableEveryWeekOf({ venueId, staffMemberId: staffMember.id });
  const { buttonRef, focusAfterRemoving } = useFocusAfterRemoving(entries, headingRef);

  if (entries.length === 0) {
    return null;
  }
  return (
    <ItemGroup aria-label={t('unavailableEveryWeek.listLabel', { name: staffMember.name })} layout="cards">
      {entries.map((entry) => (
        <UnavailableEveryWeekRow
          key={entry.id}
          venueId={venueId}
          entry={entry}
          removeRef={buttonRef(entry.id)}
          onRemoved={() => focusAfterRemoving(entry.id)}
        />
      ))}
    </ItemGroup>
  );
}
