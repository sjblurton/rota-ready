import type { StaffMember } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { staffLinkQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ComputerStaffLink } from './computer-staff-link/computer-staff-link';
import { PhoneStaffLink } from './phone-staff-link/phone-staff-link';

interface StaffLinkDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function StaffLinkDialog({ venueId, staffMember }: StaffLinkDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const staffLink = useQuery({ ...staffLinkQuery({ venueId, staffMemberId: staffMember.id }), enabled: open });
  const isPhone = usePhoneLayout();
  const StaffLinkContent = isPhone ? PhoneStaffLink : ComputerStaffLink;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
