import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useArchiveStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';

interface ArchiveStaffMemberDialogProps {
  venueId: string;
  staffMember: StaffMember;
  onArchived?: () => void;
}

export function ArchiveStaffMemberDialog({ venueId, staffMember, onArchived }: ArchiveStaffMemberDialogProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const archive = useArchiveStaffMember({ venueId, staffMemberId: staffMember.id }, { onSuccess: onArchived });

  function ask() {
    askToConfirm({
      actionKey: `archive-staff-member:${staffMember.id}`,
      title: t('staff.archive.title', { name: staffMember.name }),
      consequence: t('staff.archive.description'),
      confirmLabel: t('staff.archive.confirm'),
      kind: 'destructive',
      onConfirm: () => archive.mutateAsync(),
    });
  }

  return (
    <DestructiveButton
      size={isPhone ? 'default' : 'sm'}
      aria-haspopup="dialog"
      aria-label={t('staff.archive.label', { name: staffMember.name })}
      onClick={ask}
    >
      {t('staff.archive.button')}
    </DestructiveButton>
  );
}
