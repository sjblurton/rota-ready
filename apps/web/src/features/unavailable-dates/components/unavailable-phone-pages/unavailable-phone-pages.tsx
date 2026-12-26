import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { UnavailableEveryWeekPhonePage } from '@/features/unavailable-every-week/components/unavailable-every-week-phone-page/unavailable-every-week-phone-page';
import { UnavailableDatesPhonePage } from './unavailable-dates-phone-page/unavailable-dates-phone-page';

interface UnavailablePhonePagesProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailablePhonePages({ venueId, staffMember }: UnavailablePhonePagesProps) {
  const { t } = useTranslation();

  return (
    <DialogBody>
      <ItemGroup aria-label={t('unavailableDates.heading')} layout="top-page-rows">
        <UnavailableEveryWeekPhonePage venueId={venueId} staffMember={staffMember} />
        <UnavailableDatesPhonePage venueId={venueId} staffMember={staffMember} />
      </ItemGroup>
    </DialogBody>
  );
}
