import { formatLocalDate } from '@rota-ready/shared';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';

export function BankHolidaysThisWeekAlert({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { bankHolidays } = useRotaWeek(rotaRef);
  if (bankHolidays.length === 0) return null;
  const names = bankHolidays
    .map(({ title, date }) => t('bankHolidays.thisWeek.day', { title, date: formatLocalDate(date) }))
    .join('; ');
  return (
    <Alert role="status" className="border-info-border bg-info text-info-foreground">
      <Flag aria-hidden="true" />
      <AlertTitle>{t('bankHolidays.thisWeek.title', { count: bankHolidays.length, names })}</AlertTitle>
    </Alert>
  );
}
