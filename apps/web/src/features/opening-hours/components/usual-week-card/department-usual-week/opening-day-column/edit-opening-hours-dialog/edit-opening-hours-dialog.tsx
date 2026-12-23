import { type Weekday } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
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
    <FormDialog
      fullScreenUntil="lg"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          aria-label={t(hasShiftNeeds ? 'openingHours.edit.labelWithShiftNeeds' : 'openingHours.edit.label', {
            weekday: weekdayName,
          })}
        >
          {t('openingHours.edit.button')}
        </Button>
      }
      title={t(hasShiftNeeds ? 'openingHours.edit.titleWithShiftNeeds' : 'openingHours.edit.title', {
        weekday: weekdayName,
      })}
      description={t('openingHours.edit.description')}
      size="wide"
      closeButtonOnComputer={false}
    >
      {hasShiftNeeds ? (
        <EditDayWithShiftNeeds department={department} weekday={weekday} onDone={() => setOpen(false)} />
      ) : (
        <EditDayForm department={department} weekday={weekday} shiftNeeds={null} onDone={() => setOpen(false)} />
      )}
    </FormDialog>
  );
}
