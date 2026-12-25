import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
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
    <Item role="listitem" layout="page-row">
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
            <DialogDescription>{staffMember.name}</DialogDescription>
          </DialogHeader>
          <UnavailableDatesPhoneList venueId={venueId} staffMember={staffMember} />
        </DialogContent>
      </Dialog>
    </Item>
  );
}
