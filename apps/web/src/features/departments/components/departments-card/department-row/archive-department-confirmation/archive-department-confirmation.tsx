import { type Department } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveHint } from '@/features/departments/hooks/use-archive-hint/use-archive-hint';
import { useArchiveDepartment } from '@/features/departments/queries/department-mutations/department-mutations';
import { apiErrorMessage } from '@/i18n/api-error-message';

type ArchiveDepartmentConfirmationProps = {
  venueId: string;
  department: Department;
  onDone: () => void;
};

export function ArchiveDepartmentConfirmation({ venueId, department, onDone }: ArchiveDepartmentConfirmationProps) {
  const { t } = useTranslation();
  const hint = useArchiveHint({ venueId, departmentId: department.id });
  const [refusal, setRefusal] = useState<Error | null>(null);
  const archive = useArchiveDepartment(
    { venueId, departmentId: department.id },
    { onSuccess: onDone, onRefused: setRefusal },
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">{t('departments.archive.title', { name: department.name })}</span>{' '}
        <span className="text-muted-foreground">{hint}</span>
      </p>
      {refusal && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(t, refusal)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('departments.archive.cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate()}>
          {t('departments.archive.submit')}
        </Button>
      </div>
    </div>
  );
}
