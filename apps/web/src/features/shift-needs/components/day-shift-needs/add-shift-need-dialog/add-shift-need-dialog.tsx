import type { Weekday } from '@rota-ready/shared';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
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
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          aria-label={t('shiftNeeds.add.label', { weekday: weekdayName })}
        >
          <PlusIcon aria-hidden="true" />
          {t('shiftNeeds.add.button')}
        </Button>
      }
      title={t('shiftNeeds.add.title', { weekday: weekdayName })}
      description={t('shiftNeeds.form.description')}
      closeButtonOnComputer={false}
    >
      <AddShiftNeedForm department={department} weekday={weekday} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
