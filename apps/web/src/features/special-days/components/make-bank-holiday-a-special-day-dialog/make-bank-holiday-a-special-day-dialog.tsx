import { formatLocalDate, specialDayOn, type BankHoliday } from '@rota-ready/shared';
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
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';

type MakeBankHolidayASpecialDayDialogProps = {
  venueId: string;
  bankHoliday: BankHoliday;
};

export function MakeBankHolidayASpecialDayDialog({ venueId, bankHoliday }: MakeBankHolidayASpecialDayDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const date = formatLocalDate(bankHoliday.date, { withYear: true });
  if (specialDayOn(bankHoliday.date, specialDays)) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('specialDays.fromBankHoliday.label', { title: bankHoliday.title, date })}
        >
          {t('specialDays.fromBankHoliday.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{t('specialDays.fromBankHoliday.title', { title: bankHoliday.title })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <AddSpecialDayForm venueId={venueId} bankHoliday={bankHoliday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
