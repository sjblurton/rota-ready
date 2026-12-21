import { formatLocalDate } from '@rota-ready/shared';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableHead } from '@/shadcn/components/ui/table';
import { cn } from '@/shadcn/lib/utils';
import { markerIcon, todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheet } from '../day-sheet/day-sheet';
import { DayHeadButton } from '../day-head-button/day-head-button';
import { DayLabel } from './day-label/day-label';

interface RotaDayHeadProps {
  rotaRef: RotaRef;
  today: string;
  day: RotaDay;
}

export function RotaDayHead({ rotaRef, today, day }: RotaDayHeadProps) {
  const { t } = useTranslation();
  return (
    <TableHead
      className={cn('h-auto py-2 align-top', tintOf(day), day.isToday && cn('border-t-4 border-x-2', todayClassName))}
    >
      <DaySheet
        rotaRef={rotaRef}
        today={today}
        date={day.date}
        trigger={
          <DayHeadButton className="items-start text-left">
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
          </DayHeadButton>
        }
      />
    </TableHead>
  );
}
