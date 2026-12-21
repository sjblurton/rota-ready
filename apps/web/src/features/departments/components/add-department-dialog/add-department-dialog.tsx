import { DEPARTMENT_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { AddDepartmentForm } from './add-department-form/add-department-form';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

export function AddDepartmentDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [open, setOpen] = useState(false);

  return (
    <FormDialog
      open={open}
      fullScreenUntil="lg"
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline" disabled={departments.length >= DEPARTMENT_LIMIT}>
          {t('departments.add.button')}
        </Button>
      }
      title={t('departments.add.title')}
      description={t('departments.add.description')}
    >
      <AddDepartmentForm venueId={venueId} departments={departments} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
