import { DEPARTMENT_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { AddDepartmentForm } from './add-department-form/add-department-form';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

type AddDepartmentDialogProps = { venueId: string; layout: 'card' | 'footer' };

export function AddDepartmentDialog({ venueId, layout }: AddDepartmentDialogProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [open, setOpen] = useState(false);

  const look = layout === 'card' ? ({ size: 'sm', variant: 'outline' } as const) : {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button {...look} disabled={departments.length >= DEPARTMENT_LIMIT}>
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
