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
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { UnavailableEveryWeekPhoneList } from './unavailable-every-week-phone-list/unavailable-every-week-phone-list';

interface UnavailableEveryWeekPhonePageProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekPhonePage({ venueId, staffMember }: UnavailableEveryWeekPhonePageProps) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const entries = useUnavailableEveryWeekOf({ venueId, staffMemberId: staffMember.id });

  return (
    <Item role="listitem" layout="page-row">
      <Dialog>
        <DialogTrigger asChild>
          <PageRowButton
            heading={t('unavailableEveryWeek.heading')}
            summary={entries.length === 0 ? t('unavailableDates.none') : entries.map(summaryOf).join(', ')}
          />
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('unavailableEveryWeek.heading')}</DialogTitle>
            <DialogDescription>{staffMember.name}</DialogDescription>
          </DialogHeader>
          <UnavailableEveryWeekPhoneList venueId={venueId} staffMember={staffMember} />
        </DialogContent>
      </Dialog>
    </Item>
  );
}
