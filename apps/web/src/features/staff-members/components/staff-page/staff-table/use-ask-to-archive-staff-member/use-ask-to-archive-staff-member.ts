import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useArchiveStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';

interface UseAskToArchiveStaffMemberArguments {
  venueId: string;
  staffMember: StaffMember;
  onArchived?: () => void;
  focusIfOpenerGone?: () => HTMLElement | null;
}

export function useAskToArchiveStaffMember({
  venueId,
  staffMember,
  onArchived,
  focusIfOpenerGone = () => null,
}: UseAskToArchiveStaffMemberArguments) {
  const { t } = useTranslation();
  const archive = useArchiveStaffMember({ venueId, staffMemberId: staffMember.id }, { onSuccess: onArchived });

  return function ask() {
    askToConfirm({
      actionKey: `archive-staff-member:${staffMember.id}`,
      title: t('staff.archive.title', { name: staffMember.name }),
      consequence: t('staff.archive.description'),
      confirmLabel: t('staff.archive.confirm'),
      kind: 'destructive',
      focusIfOpenerGone,
      onConfirm: () => archive.mutateAsync(),
    });
  };
}
