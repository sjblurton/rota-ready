import type { Weekday } from '@rota-ready/shared';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { AddShiftNeedForm } from './add-shift-need-form/add-shift-need-form';

interface AddShiftNeedDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
}

export function AddShiftNeedDialog({ department, weekday }: AddShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          aria-label={t('shiftNeeds.add.label', { weekday: weekdayName })}
        >
          <PlusIcon aria-hidden="true" />
          {t('shiftNeeds.add.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.add.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <AddShiftNeedForm department={department} weekday={weekday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
