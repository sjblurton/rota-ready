import { formatLocalDate } from '@rota-ready/shared';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { MakeBankHolidayASpecialDayDialog } from '@/features/special-days/components/make-bank-holiday-a-special-day-dialog/make-bank-holiday-a-special-day-dialog';
import { useBankHolidayList } from './use-bank-holiday-list';

type BankHolidayListProps = { rotaRef: RotaRef; today: string };

export function BankHolidayList({ rotaRef, today }: BankHolidayListProps) {
  const { t } = useTranslation();
  const { bankHolidays, offersSpecialDay } = useBankHolidayList(rotaRef);
  return (
    <ul className="flex flex-col">
      {bankHolidays.map((bankHoliday) => (
        <li key={bankHoliday.date} className="flex min-h-8 flex-wrap items-center gap-x-2">
          <span>
            {t('bankHolidays.thisWeek.day', { title: bankHoliday.title, date: formatLocalDate(bankHoliday.date) })}
          </span>
          {offersSpecialDay && bankHoliday.date >= today && (
            <Suspense fallback={null}>
              <MakeBankHolidayASpecialDayDialog venueId={rotaRef.venueId} bankHoliday={bankHoliday} />
            </Suspense>
          )}
        </li>
      ))}
    </ul>
  );
}
