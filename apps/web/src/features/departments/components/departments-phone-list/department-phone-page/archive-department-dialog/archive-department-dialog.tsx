import type { Department } from '@rota-ready/shared';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveDepartment } from '@/features/departments/queries/department-mutations/department-mutations';
import { apiErrorMessage } from '@/i18n/api-error-message';

type ArchiveDepartmentDialogProps = { venueId: string; department: Department; onDone: () => void };

export function ArchiveDepartmentDialog({ venueId, department, onDone }: ArchiveDepartmentDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [refusal, setRefusal] = useState<Error | null>(null);
  const archive = useArchiveDepartment(
    { venueId, departmentId: department.id },
    { onSuccess: onDone, onRefused: setRefusal },
  );

  function confirm(event: MouseEvent) {
    event.preventDefault();
    archive.mutate();
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        setRefusal(null);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11 w-full text-destructive">
          {t('departments.archive.label', { name: department.name })}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('departments.archive.title', { name: department.name })}</AlertDialogTitle>
          <AlertDialogDescription>{t('departments.archive.hint')}</AlertDialogDescription>
        </AlertDialogHeader>
        {refusal && (
          <p role="alert" className="text-sm text-destructive">
            {apiErrorMessage(t, refusal)}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t('departments.archive.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={archive.isPending} onClick={confirm}>
            {t('departments.archive.submit')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
