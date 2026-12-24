import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { BankHolidaySpecialDayDialog } from '@/features/special-days/components/bank-holiday-special-day-dialog/bank-holiday-special-day-dialog';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { useDayBankHolidayButton } from './use-day-bank-holiday-button';

type DayBankHolidayButtonProps = { rotaRef: RotaRef; today: string; date: string };

export function DayBankHolidayButton({ rotaRef, today, date }: DayBankHolidayButtonProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { bankHoliday, isSpecialDay, focusWhenButtonGone } = useDayBankHolidayButton({ rotaRef, today, date });
  if (!bankHoliday) {
    return null;
  }

  return (
    <BankHolidaySpecialDayDialog
      venueId={rotaRef.venueId}
      bankHoliday={bankHoliday}
      onCloseAutoFocus={focusWhenButtonGone}
    >
      {!isSpecialDay && (
        <Button type="button" variant="outline" className={isPhone ? 'min-h-11 w-full text-base' : 'self-start'}>
          {t('specialDays.fromBankHoliday.button')}
        </Button>
      )}
    </BankHolidaySpecialDayDialog>
  );
}
