import { useTranslation } from 'react-i18next';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';
import { useIsSavingSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { usePhoneLine } from '@/lib/use-phone-line/use-phone-line';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';

export function AddSpecialDayPhoneDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const line = usePhoneLine(useIsSavingSpecialDay(venueId));

  return (
    <Dialog open={line.isOpen} onOpenChange={line.changeOpen}>
      <DialogTrigger asChild>
        <Button type="button">{t('specialDays.onPhone.add')}</Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('specialDays.form.addTitle')}</DialogTitle>
        </DialogHeader>
        <LeaveGuardContext value={line.leaveGuard}>
          <AddSpecialDayForm venueId={venueId} bankHoliday={null} onDone={line.close} />
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
