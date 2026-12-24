import type { StaffMember } from '@rota-ready/shared';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useFocusAfterRemoving } from '@/lib/use-focus-after-removing/use-focus-after-removing';
import { UnavailableDatePhoneRow } from './unavailable-date-phone-row/unavailable-date-phone-row';

type UnavailableDatePhoneRowsProps = {
  venueId: string;
  staffMember: StaffMember;
  openerRef: RefObject<HTMLButtonElement | null>;
};

export function UnavailableDatePhoneRows({ venueId, staffMember, openerRef }: UnavailableDatePhoneRowsProps) {
  const { t } = useTranslation();
  const unavailableDates = useUnavailableDatesOf({ venueId, staffMemberId: staffMember.id });
  const { buttonRef, focusAfterRemoving } = useFocusAfterRemoving(unavailableDates, openerRef);

  if (unavailableDates.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('unavailableDates.none')}</p>;
  }
  return (
    <ItemGroup aria-label={t('unavailableDates.listLabel', { name: staffMember.name })} layout="page-rows">
      {unavailableDates.map((unavailableDate) => (
        <UnavailableDatePhoneRow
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
