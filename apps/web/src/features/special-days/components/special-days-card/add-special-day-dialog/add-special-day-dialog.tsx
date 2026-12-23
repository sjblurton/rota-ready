import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';

export function AddSpecialDayDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <FormDialog
      fullScreenUntil="lg"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" className="self-start">
          {t('specialDays.add')}
        </Button>
      }
      title={t('specialDays.form.addTitle')}
      description={t('specialDays.form.description')}
      size="wide"
      closeButtonOnComputer={false}
    >
      <AddSpecialDayForm venueId={venueId} bankHoliday={null} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
