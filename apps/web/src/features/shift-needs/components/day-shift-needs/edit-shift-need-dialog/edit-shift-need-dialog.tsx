import type { ShiftNeed } from '@rota-ready/shared';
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
import { useShiftNeedText } from '@/features/shift-needs/hooks/shift-need-text/shift-need-text';
import { EditShiftNeedForm } from './edit-shift-need-form/edit-shift-need-form';

interface EditShiftNeedDialogProps {
  department: DepartmentRef;
  shiftNeed: ShiftNeed;
}

export function EditShiftNeedDialog({ department, shiftNeed }: EditShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { roleName, times: shownTimes, headcount } = useShiftNeedText(department, shiftNeed);
  const weekdayName = t(`openingHours.weekday.${shiftNeed.weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          aria-label={t('shiftNeeds.edit.label', { role: roleName, times: shownTimes, count: shiftNeed.headcount })}
          className="h-auto w-full min-w-0 flex-col items-stretch gap-0 px-2 py-1 text-left font-normal whitespace-normal"
        >
          <span className="font-medium break-words">{roleName}</span>
          <span className="flex flex-wrap justify-between gap-x-2 text-muted-foreground">
            <span>{shownTimes}</span>
            <span>{headcount}</span>
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.edit.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <EditShiftNeedForm department={department} shiftNeed={shiftNeed} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
