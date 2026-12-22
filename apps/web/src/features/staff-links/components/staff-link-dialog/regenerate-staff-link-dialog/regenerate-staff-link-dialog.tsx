import { firstNameOf, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useRegenerateStaffLink } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface RegenerateStaffLinkDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function RegenerateStaffLinkDialog({ venueId, staffMember }: RegenerateStaffLinkDialogProps) {
  const { t } = useTranslation();
  const firstName = firstNameOf(staffMember.name);
  const regenerate = useRegenerateStaffLink({ venueId, staffMemberId: staffMember.id });

  function ask() {
    askToConfirm({
      actionKey: `regenerate-staff-link:${staffMember.id}`,
      title: t('staffLink.regenerate.title', { firstName }),
      consequence: t('staffLink.regenerate.description', { firstName }),
      confirmLabel: t('staffLink.regenerate.confirm'),
      isDestructive: true,
      onConfirm: () => regenerate.mutateAsync(),
    });
  }

  return (
    <Button variant="outline" aria-haspopup="dialog" onClick={ask}>
      {t('staffLink.regenerate.button')}
    </Button>
  );
}
