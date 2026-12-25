import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveRoleQuestion } from './use-archive-role-question/use-archive-role-question';

type ArchiveRoleDialogProps = { venueId: string; role: Role; onDone: () => void };

export function ArchiveRoleDialog({ venueId, role, onDone }: ArchiveRoleDialogProps) {
  const { t } = useTranslation();
  const question = useArchiveRoleQuestion({ venueId, role, onArchived: onDone });

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full text-destructive hover:text-destructive"
      aria-haspopup="dialog"
      disabled={question.isChanging}
      onClick={question.ask}
    >
      {t('roles.manage.archiveLabel', { name: role.name })}
    </Button>
  );
}
