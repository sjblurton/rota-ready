import type { SpecialDay } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { shownDateOf } from '@/features/special-days/utils/special-day-shown-date/special-day-shown-date';
import { EditSpecialDayForm } from '@/features/special-days/components/edit-special-day-form/edit-special-day-form';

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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t(`specialDays.edit.label.${repeats}`, { date, title })}>
          {t('specialDays.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{t(`specialDays.form.editTitle.${repeats}`, { date, title })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
