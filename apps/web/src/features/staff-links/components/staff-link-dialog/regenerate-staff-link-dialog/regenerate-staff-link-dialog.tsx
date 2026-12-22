import { firstNameOf, type StaffMember } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useRegenerateStaffLink } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface RegenerateStaffLinkDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function RegenerateStaffLinkDialog({ venueId, staffMember }: RegenerateStaffLinkDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const firstName = firstNameOf(staffMember.name);
  const regenerate = useRegenerateStaffLink(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: () => setOpen(false),
    },
  );

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="outline">{t('staffLink.regenerate.button')}</Button>}
      title={t('staffLink.regenerate.title', { firstName })}
      description={t('staffLink.regenerate.description', { firstName })}
      cancelLabel={t('staffLink.regenerate.cancel')}
      confirmLabel={t('staffLink.regenerate.confirm')}
      isDestructive
      isConfirmDisabled={regenerate.isPending}
      onConfirm={() => regenerate.mutate()}
    />
  );
}
