import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { useArchiveHint } from '@/features/departments/hooks/use-archive-hint/use-archive-hint';
import { useArchiveDepartment } from '@/features/departments/queries/department-mutations/department-mutations';

type ArchiveDepartmentDialogProps = { venueId: string; department: Department; onDone: () => void };

export function ArchiveDepartmentDialog({ venueId, department, onDone }: ArchiveDepartmentDialogProps) {
  const { t } = useTranslation();
  const hint = useArchiveHint({ venueId, departmentId: department.id });
  const archive = useArchiveDepartment({ venueId, departmentId: department.id }, { onSuccess: onDone });

  function ask() {
    askToConfirm({
      actionKey: `archive-department:${department.id}`,
      title: t('departments.archive.title', { name: department.name }),
      consequence: hint,
      confirmLabel: t('departments.archive.submit'),
      kind: 'destructive',
      onConfirm: () => archive.mutateAsync(),
    });
  }

  return (
    <DestructiveButton
      type="button"
      className="h-auto min-h-11 w-full shrink text-base whitespace-normal"
      aria-haspopup="dialog"
      onClick={ask}
    >
      {t('departments.archive.label', { name: department.name })}
    </DestructiveButton>
  );
}
