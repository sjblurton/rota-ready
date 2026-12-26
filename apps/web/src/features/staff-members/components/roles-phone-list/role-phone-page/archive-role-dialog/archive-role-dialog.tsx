import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { useArchiveRoleQuestion } from './use-archive-role-question/use-archive-role-question';

type ArchiveRoleDialogProps = { venueId: string; role: Role; onDone: () => void };

export function ArchiveRoleDialog({ venueId, role, onDone }: ArchiveRoleDialogProps) {
  const { t } = useTranslation();
  const question = useArchiveRoleQuestion({ venueId, role, onArchived: onDone });

  return (
    <DestructiveButton
      type="button"
      className="h-auto min-h-11 w-full shrink text-base whitespace-normal"
      aria-haspopup="dialog"
      disabled={question.isChanging}
      onClick={question.ask}
    >
      {t('roles.manage.archiveLabel', { name: role.name })}
    </DestructiveButton>
  );
}
