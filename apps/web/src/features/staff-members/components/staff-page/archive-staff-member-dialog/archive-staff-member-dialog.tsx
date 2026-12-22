import type { StaffMember } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';

interface ArchiveStaffMemberDialogProps {
  venueId: string;
  staffMember: StaffMember;
  onArchived?: () => void;
}

export function ArchiveStaffMemberDialog({ venueId, staffMember, onArchived }: ArchiveStaffMemberDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const archive = useArchiveStaffMember(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: () => {
        onArchived?.();
        setOpen(false);
      },
    },
  );

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="destructive" size="sm" aria-label={t('staff.archive.label', { name: staffMember.name })}>
          {t('staff.archive.button')}
        </Button>
      }
      title={t('staff.archive.title', { name: staffMember.name })}
      description={t('staff.archive.description')}
      cancelLabel={t('staff.archive.cancel')}
      confirmLabel={t('staff.archive.confirm')}
      isDestructive
      isConfirmDisabled={archive.isPending}
      onConfirm={() => archive.mutate()}
    />
  );
}
