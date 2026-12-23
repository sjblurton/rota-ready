import { type Weekday } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { EditDayForm } from './edit-day-form/edit-day-form';
import { EditDayWithShiftNeeds } from './edit-day-with-shift-needs/edit-day-with-shift-needs';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';

interface EditOpeningHoursDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
  hasShiftNeeds: boolean;
}

export function EditOpeningHoursDialog({ department, weekday, hasShiftNeeds }: EditOpeningHoursDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t(hasShiftNeeds ? 'openingHours.edit.labelWithShiftNeeds' : 'openingHours.edit.label', {
            weekday: weekdayName,
          })}
        >
          {t('openingHours.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>
            {t(hasShiftNeeds ? 'openingHours.edit.titleWithShiftNeeds' : 'openingHours.edit.title', {
              weekday: weekdayName,
            })}
          </DialogTitle>
          <DialogDescription>{t('openingHours.edit.description')}</DialogDescription>
        </DialogHeader>
        {hasShiftNeeds ? (
          <EditDayWithShiftNeeds department={department} weekday={weekday} onDone={() => setOpen(false)} />
        ) : (
          <EditDayForm department={department} weekday={weekday} shiftNeeds={null} onDone={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
