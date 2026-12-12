import { DEPARTMENT_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { AddDepartmentForm } from './add-department-form/add-department-form';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

export function AddDepartmentDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={departments.length >= DEPARTMENT_LIMIT}>
          {t('departments.add.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('departments.add.title')}</DialogTitle>
          <DialogDescription>{t('departments.add.description')}</DialogDescription>
        </DialogHeader>
        <AddDepartmentForm venueId={venueId} departments={departments} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
