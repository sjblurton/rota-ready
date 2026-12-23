import { formatLocalDate } from '@rota-ready/shared';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { markerIcon } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { DayLabel } from './day-label/day-label';

export function RotaDayHeadContent({ day }: { day: RotaDay }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-1">
        {formatLocalDate(day.date)}
        {day.bankHolidayTitle && (
          <Flag
            role="img"
            aria-label={t('rota.day.bankHoliday', { title: day.bankHolidayTitle })}
            className="size-3.5"
          />
        )}
      </span>
      {day.isToday && <DayLabel icon={markerIcon.today}>{t('rota.day.today')}</DayLabel>}
      {day.isPast && <DayLabel icon={markerIcon.past}>{t('rota.day.past')}</DayLabel>}
      {day.isClosed && <DayLabel icon={markerIcon.closed}>{t('rota.day.closed')}</DayLabel>}
    </span>
  );
}
