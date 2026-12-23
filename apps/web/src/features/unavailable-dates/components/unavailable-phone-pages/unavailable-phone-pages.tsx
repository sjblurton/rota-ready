import type { StaffMember } from '@rota-ready/shared';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { UnavailableEveryWeekPhonePage } from '@/features/unavailable-every-week/components/unavailable-every-week-phone-page/unavailable-every-week-phone-page';
import { UnavailableDatesPhonePage } from './unavailable-dates-phone-page/unavailable-dates-phone-page';

interface UnavailablePhonePagesProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailablePhonePages({ venueId, staffMember }: UnavailablePhonePagesProps) {
  return (
    <DialogBody>
      <div className="flex flex-col divide-y border-b">
        <UnavailableEveryWeekPhonePage venueId={venueId} staffMember={staffMember} />
        <UnavailableDatesPhonePage venueId={venueId} staffMember={staffMember} />
      </div>
    </DialogBody>
  );
}
