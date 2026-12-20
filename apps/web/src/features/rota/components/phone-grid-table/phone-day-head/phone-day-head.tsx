import { formatDayOfMonth, formatLocalDate, formatShortWeekday } from '@rota-ready/shared';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { markerIcon, todayClassName } from '@/features/rota/components/rota-page/rota-day-markers/rota-day-markers';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';

export function PhoneDayHead({ day }: { day: RotaDay }) {
  const { t } = useTranslation();
  const Past = markerIcon.past;
  const Closed = markerIcon.closed;
  return (
    <th
      scope="col"
      className={cn(
        'h-auto border-b-4 border-transparent px-0 py-1 text-center align-top text-xs font-normal',
        tintOf(day),
        day.isToday && todayClassName,
      )}
    >
      <span className="sr-only">{formatLocalDate(day.date)}</span>
      <span aria-hidden="true" className="flex flex-col items-center leading-tight">
        <span>{formatShortWeekday(day.date)}</span>
        <span className="text-base font-semibold">{formatDayOfMonth(day.date)}</span>
      </span>
      <span className="flex min-h-3 items-center justify-center gap-0.5">
        {day.isToday && <span className="sr-only">{t('rota.day.today')}</span>}
        {day.isPast && <Past role="img" aria-label={t('rota.day.past')} className="size-3" />}
        {day.isClosed && <Closed role="img" aria-label={t('rota.day.closed')} className="size-3" />}
        {day.bankHolidayTitle && (
          <Flag role="img" aria-label={t('rota.day.bankHoliday', { title: day.bankHolidayTitle })} className="size-3" />
        )}
      </span>
    </th>
  );
}
