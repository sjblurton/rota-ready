import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { UnavailableDatesPhoneList } from './unavailable-dates-phone-list/unavailable-dates-phone-list';

interface UnavailableDatesPhonePageProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesPhonePage({ venueId, staffMember }: UnavailableDatesPhonePageProps) {
  const { t } = useTranslation();
  const { length: count } = useUnavailableDatesOf({ venueId, staffMemberId: staffMember.id });

  return (
    <Dialog>
      <DialogTrigger asChild>
        <PageRowButton
          heading={t('unavailableDates.onDatesHeading')}
          summary={count === 0 ? t('unavailableDates.none') : t('unavailableDates.dateCount', { count })}
        />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('unavailableDates.onDatesHeading')}</DialogTitle>
          <DialogDescription className="break-words">{staffMember.name}</DialogDescription>
        </DialogHeader>
        <UnavailableDatesPhoneList venueId={venueId} staffMember={staffMember} />
      </DialogContent>
    </Dialog>
  );
}
