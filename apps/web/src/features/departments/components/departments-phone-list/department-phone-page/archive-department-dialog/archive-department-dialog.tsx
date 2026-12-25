import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveDepartment } from '@/features/departments/queries/department-mutations/department-mutations';

type ArchiveDepartmentDialogProps = { venueId: string; department: Department; onDone: () => void };

export function ArchiveDepartmentDialog({ venueId, department, onDone }: ArchiveDepartmentDialogProps) {
  const { t } = useTranslation();
  const archive = useArchiveDepartment({ venueId, departmentId: department.id }, { onSuccess: onDone });

  function ask() {
    askToConfirm({
      actionKey: `archive-department:${department.id}`,
      title: t('departments.archive.title', { name: department.name }),
      consequence: t('departments.archive.hint'),
      confirmLabel: t('departments.archive.submit'),
      kind: 'destructive',
      onConfirm: () => archive.mutateAsync(),
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full text-destructive hover:text-destructive"
      aria-haspopup="dialog"
      onClick={ask}
    >
      {t('departments.archive.label', { name: department.name })}
    </Button>
  );
}
