import type { SpecialDay } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { shownDateOf } from '../special-day-shown-date/special-day-shown-date';
import { EditSpecialDayForm } from './edit-special-day-form/edit-special-day-form';

const repetition = { oneOff: 'oneOff', repeating: 'repeating', bankHoliday: 'bankHoliday' } as const;

function repetitionOf(specialDay: SpecialDay) {
  if (specialDay.followsBankHoliday) {
    return repetition.bankHoliday;
  }
  return specialDay.repeatsEveryYear ? repetition.repeating : repetition.oneOff;
}

interface EditSpecialDayDialogProps {
  venueId: string;
  specialDay: SpecialDay;
}

export function EditSpecialDayDialog({ venueId, specialDay }: EditSpecialDayDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const date = shownDateOf(specialDay);
  const repeats = repetitionOf(specialDay);
  const title = specialDay.followsBankHoliday?.title;

  return (
    <FormDialog
      fullScreenUntil="lg"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="ghost" size="sm" aria-label={t(`specialDays.edit.label.${repeats}`, { date, title })}>
          {t('specialDays.edit.button')}
        </Button>
      }
      title={t(`specialDays.form.editTitle.${repeats}`, { date, title })}
      description={t('specialDays.form.description')}
      size="wide"
      closeButtonOnComputer={false}
    >
      <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
