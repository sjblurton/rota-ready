import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { BigButton } from '@/components/big-button/big-button';
import { destructiveLooks } from '@/components/destructive-looks/destructive-looks';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useStaffPhoneMore } from './use-staff-phone-more';

interface StaffPhoneMoreProps {
  venueId: string;
  staffMember: StaffMember;
  onArchived: () => void;
}

export function StaffPhoneMore({ venueId, staffMember, onArchived }: StaffPhoneMoreProps) {
  const { t } = useTranslation();
  const { isOpen, changeOpen, leaveFocusToQuestion, moreButton, archive } = useStaffPhoneMore({
    venueId,
    staffMember,
    onArchived,
  });

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button ref={moreButton} variant="outline">
          {t('staff.onPhone.more')}
        </Button>
      </DialogTrigger>
      <DialogContent onCloseAutoFocus={leaveFocusToQuestion}>
        <DialogHeader>
          <DialogTitle>{t('staff.onPhone.more')}</DialogTitle>
          <DialogDescription>{staffMember.name}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <BigButton
            {...destructiveLooks.phone}
            className={`${destructiveLooks.phone.className} min-h-17`}
            aria-haspopup="dialog"
            aria-label={t('staff.archive.label', { name: staffMember.name })}
            onClick={archive}
          >
            {t('staff.archive.button')}
          </BigButton>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
