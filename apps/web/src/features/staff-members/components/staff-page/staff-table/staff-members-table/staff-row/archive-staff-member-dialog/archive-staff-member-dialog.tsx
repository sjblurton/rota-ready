import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { useAskToArchiveStaffMember } from '@/features/staff-members/components/staff-page/staff-table/use-ask-to-archive-staff-member/use-ask-to-archive-staff-member';

interface ArchiveStaffMemberDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function ArchiveStaffMemberDialog({ venueId, staffMember }: ArchiveStaffMemberDialogProps) {
  const { t } = useTranslation();
  const ask = useAskToArchiveStaffMember({ venueId, staffMember });

  return (
    <DestructiveButton
      size="sm"
      aria-haspopup="dialog"
      aria-label={t('staff.archive.label', { name: staffMember.name })}
      onClick={ask}
    >
      {t('staff.archive.button')}
    </DestructiveButton>
  );
}
