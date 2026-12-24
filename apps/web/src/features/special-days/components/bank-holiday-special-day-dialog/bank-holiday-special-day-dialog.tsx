import { specialDayOn, type BankHoliday } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';
import { EditSpecialDayForm } from '@/features/special-days/components/edit-special-day-form/edit-special-day-form';
import { useIsSavingSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { usePhoneLine } from '@/lib/use-phone-line/use-phone-line';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';

type BankHolidaySpecialDayDialogProps = {
  venueId: string;
  bankHoliday: BankHoliday;
  children: ReactNode;
};

export function BankHolidaySpecialDayDialog({ venueId, bankHoliday, children }: BankHolidaySpecialDayDialogProps) {
  const { t } = useTranslation();
  const line = usePhoneLine(useIsSavingSpecialDay(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const specialDay = specialDayOn(bankHoliday.date, specialDays);

  return (
    <Dialog open={line.isOpen} onOpenChange={line.changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t(specialDay ? 'specialDays.onPhone.title' : 'specialDays.form.addTitle')}</DialogTitle>
        </DialogHeader>
        <LeaveGuardContext value={line.leaveGuard}>
          {specialDay ? (
            <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={line.close} />
          ) : (
            <AddSpecialDayForm venueId={venueId} bankHoliday={bankHoliday} onDone={line.close} />
          )}
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
