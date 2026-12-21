import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/components/accordion-line/accordion-line';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { Alert, AlertDescription, AlertTitle } from '@/shadcn/components/ui/alert';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { BankHolidayList } from './bank-holiday-list/bank-holiday-list';

type BankHolidaysThisWeekAlertProps = { rotaRef: RotaRef; today: string };

export function BankHolidaysThisWeekAlert({ rotaRef, today }: BankHolidaysThisWeekAlertProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { bankHolidays } = useRotaWeek(rotaRef);
  if (bankHolidays.length === 0) {
    return null;
  }
  const title = t('bankHolidays.thisWeek.title', { count: bankHolidays.length });
  if (isPhone) {
    return (
      <div role="status">
        <AccordionLine tone="info" icon={<Flag aria-hidden="true" className="size-4 shrink-0" />} label={title}>
          <BankHolidayList rotaRef={rotaRef} today={today} />
        </AccordionLine>
      </div>
    );
  }
  return (
    <Alert role="status" className="border-info-border bg-info text-info-foreground">
      <Flag aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="text-info-foreground">
        <BankHolidayList rotaRef={rotaRef} today={today} />
      </AlertDescription>
    </Alert>
  );
}
