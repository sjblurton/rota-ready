import { formatLocalDate } from '@rota-ready/shared';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/components/accordion-line/accordion-line';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { Alert, AlertDescription, AlertTitle } from '@/shadcn/components/ui/alert';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { MakeBankHolidayASpecialDayDialog } from '@/features/special-days/components/make-bank-holiday-a-special-day-dialog/make-bank-holiday-a-special-day-dialog';

type BankHolidaysThisWeekAlertProps = { rotaRef: RotaRef; today: string };

export function BankHolidaysThisWeekAlert({ rotaRef, today }: BankHolidaysThisWeekAlertProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { bankHolidays } = useRotaWeek(rotaRef);
  if (bankHolidays.length === 0) {
    return null;
  }
  const title = t('bankHolidays.thisWeek.title', { count: bankHolidays.length });
  const list = (
    <ul className="flex flex-col">
      {bankHolidays.map((bankHoliday) => (
        <li key={bankHoliday.date} className="flex min-h-8 flex-wrap items-center gap-x-2">
          <span>
            {t('bankHolidays.thisWeek.day', { title: bankHoliday.title, date: formatLocalDate(bankHoliday.date) })}
          </span>
          {bankHoliday.date >= today && (
            <MakeBankHolidayASpecialDayDialog venueId={rotaRef.venueId} bankHoliday={bankHoliday} />
          )}
        </li>
      ))}
    </ul>
  );
  if (isPhone) {
    return (
      <div role="status">
        <AccordionLine tone="info" icon={<Flag aria-hidden="true" className="size-4 shrink-0" />} label={title}>
          {list}
        </AccordionLine>
      </div>
    );
  }
  return (
    <Alert role="status" className="border-info-border bg-info text-info-foreground">
      <Flag aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="text-info-foreground">{list}</AlertDescription>
    </Alert>
  );
}
