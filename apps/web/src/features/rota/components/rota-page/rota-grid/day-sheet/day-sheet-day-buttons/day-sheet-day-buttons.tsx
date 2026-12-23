import { addDays, formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDayPeople } from '../use-day-people/use-day-people';

interface DaySheetDayButtonsProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  onDateChange: (date: string) => void;
}

export function DaySheetDayButtons({ rotaRef, today, date, onDateChange }: DaySheetDayButtonsProps) {
  const { t } = useTranslation();
  const { hasPreviousDay, hasNextDay } = useDayPeople({ rotaRef, today, date });
  const previous = addDays(date, -1);
  const next = addDays(date, 1);

  return (
    <DialogFooter className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-2">
      {hasPreviousDay ? (
        <Button type="button" variant="outline" onClick={() => onDateChange(previous)}>
          <span className="sr-only">{t('rota.daySheet.previousDay')}</span>
          {formatLocalDate(previous)}
        </Button>
      ) : (
        <span />
      )}
      {hasNextDay && (
        <Button type="button" variant="outline" className="col-start-2" onClick={() => onDateChange(next)}>
          <span className="sr-only">{t('rota.daySheet.nextDay')}</span>
          {formatLocalDate(next)}
        </Button>
      )}
    </DialogFooter>
  );
}
