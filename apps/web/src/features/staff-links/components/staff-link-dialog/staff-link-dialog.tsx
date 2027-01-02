import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ComputerStaffLink } from './computer-staff-link/computer-staff-link';
import { PhoneStaffLink } from './phone-staff-link/phone-staff-link';
import { useStaffLinkDialog } from './use-staff-link-dialog/use-staff-link-dialog';

interface StaffLinkDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function StaffLinkDialog({ venueId, staffMember }: StaffLinkDialogProps) {
  const { t } = useTranslation();
  const { open, onOpenChange, staffLink } = useStaffLinkDialog({ venueId, staffMemberId: staffMember.id });
  const isPhone = usePhoneLayout();
  const StaffLinkContent = isPhone ? PhoneStaffLink : ComputerStaffLink;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant={isPhone ? 'default' : 'outline'}
          size={isPhone ? 'default' : 'sm'}
          aria-label={t('staffLink.label', { name: staffMember.name })}
        >
          {t('staffLink.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <StaffLinkContent venueId={venueId} staffMember={staffMember} staffLink={staffLink} />
      </DialogContent>
    </Dialog>
  );
}
