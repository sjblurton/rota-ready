import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DateSpecialDayDialog } from '@/features/special-days/components/date-special-day-dialog/date-special-day-dialog';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { useDaySpecialDayButton } from './use-day-special-day-button';

type DaySpecialDayButtonProps = { rotaRef: RotaRef; today: string; date: string };

export function DaySpecialDayButton({ rotaRef, today, date }: DaySpecialDayButtonProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { canOpen, bankHoliday, isSpecialDay, focusWhenButtonGone } = useDaySpecialDayButton({ rotaRef, today, date });
  if (!canOpen) {
    return null;
  }

  return (
    <DateSpecialDayDialog
      venueId={rotaRef.venueId}
      date={date}
      bankHoliday={bankHoliday}
      onCloseAutoFocus={focusWhenButtonGone}
    >
      {!isSpecialDay && (
        <Button type="button" variant="outline" className={isPhone ? 'min-h-11 w-full text-base' : 'self-start'}>
          {t('specialDays.fromBankHoliday.button')}
        </Button>
      )}
    </DateSpecialDayDialog>
  );
}
