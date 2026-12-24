import type { BankHoliday } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';
import { EditSpecialDayForm } from '@/features/special-days/components/edit-special-day-form/edit-special-day-form';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useBankHolidaySpecialDayDialog } from './use-bank-holiday-special-day-dialog';

type BankHolidaySpecialDayDialogProps = {
  venueId: string;
  bankHoliday: BankHoliday;
  children: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
};

export function BankHolidaySpecialDayDialog({
  venueId,
  bankHoliday,
  children,
  onCloseAutoFocus,
}: BankHolidaySpecialDayDialogProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { isOpen, changeOpen, close, leaveGuard, specialDay } = useBankHolidaySpecialDayDialog(
    venueId,
    bankHoliday.date,
  );

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        size="wide"
        {...(isPhone && { 'aria-describedby': undefined })}
        {...(onCloseAutoFocus && { onCloseAutoFocus })}
      >
        <DialogHeader>
          <DialogTitle>{t(specialDay ? 'specialDays.onPhone.title' : 'specialDays.form.addTitle')}</DialogTitle>
          {!isPhone && <DialogDescription>{t('specialDays.form.description')}</DialogDescription>}
        </DialogHeader>
        <LeaveGuardContext value={leaveGuard}>
          {specialDay ? (
            <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={close} />
          ) : (
            <AddSpecialDayForm venueId={venueId} bankHoliday={bankHoliday} onDone={close} />
          )}
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
