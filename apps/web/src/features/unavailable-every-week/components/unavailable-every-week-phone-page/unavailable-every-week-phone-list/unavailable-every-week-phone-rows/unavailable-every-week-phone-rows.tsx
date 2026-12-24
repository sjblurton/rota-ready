import type { StaffMember } from '@rota-ready/shared';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useFocusAfterRemoving } from '@/lib/use-focus-after-removing/use-focus-after-removing';
import { UnavailableEveryWeekPhoneRow } from './unavailable-every-week-phone-row/unavailable-every-week-phone-row';

type UnavailableEveryWeekPhoneRowsProps = {
  venueId: string;
  staffMember: StaffMember;
  openerRef: RefObject<HTMLButtonElement | null>;
};

export function UnavailableEveryWeekPhoneRows({ venueId, staffMember, openerRef }: UnavailableEveryWeekPhoneRowsProps) {
  const { t } = useTranslation();
  const entries = useUnavailableEveryWeekOf({ venueId, staffMemberId: staffMember.id });
  const { removeRef, focusAfterRemoving } = useFocusAfterRemoving(entries, openerRef);

  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('unavailableEveryWeek.none')}</p>;
  }
  return (
    <ItemGroup aria-label={t('unavailableEveryWeek.listLabel', { name: staffMember.name })} layout="page-rows">
      {entries.map((entry) => (
        <UnavailableEveryWeekPhoneRow
          key={entry.id}
          venueId={venueId}
          entry={entry}
          removeRef={removeRef(entry.id)}
          onRemoved={() => focusAfterRemoving(entry.id)}
        />
      ))}
    </ItemGroup>
  );
}
