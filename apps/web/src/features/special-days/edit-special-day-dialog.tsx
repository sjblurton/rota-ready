import type { SpecialDay } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { SpecialDayForm } from '@/features/special-days/special-day-form';
import { shownDateOf } from '@/features/special-days/special-day-shown-date';

const repetition = { oneOff: 'oneOff', repeating: 'repeating', bankHoliday: 'bankHoliday' } as const;

function repetitionOf(specialDay: SpecialDay) {
  if (specialDay.followsBankHoliday) return repetition.bankHoliday;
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
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(`specialDays.form.editTitle.${repeats}`, { date, title })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <SpecialDayForm venueId={venueId} specialDay={specialDay} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
