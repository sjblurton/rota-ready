import { formatLongWeekday, formatShortWeekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DayButtonsFooter } from './day-buttons-footer/day-buttons-footer';
import { useDayButtons } from './use-day-buttons';

interface DaySheetDayButtonsProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  onDateChange: (date: string) => void;
}

export function DaySheetDayButtons({ rotaRef, today, date, onDateChange }: DaySheetDayButtonsProps) {
  const { t } = useTranslation();
  const { previous, next, hasPreviousDay, hasNextDay, previousButtonRef, nextButtonRef, showPrevious, showNext } =
    useDayButtons({ rotaRef, today, date, onDateChange });

  return (
    <DayButtonsFooter>
      {hasPreviousDay ? (
        <Button ref={previousButtonRef} type="button" variant="outline" onClick={showPrevious}>
          <span className="sr-only">{t('rota.daySheet.previousDay', { weekday: formatLongWeekday(previous) })}</span>
          <span aria-hidden="true">‹ {formatShortWeekday(previous)}</span>
        </Button>
      ) : (
        <span />
      )}
      {hasNextDay && (
        <Button ref={nextButtonRef} type="button" variant="outline" onClick={showNext}>
          <span className="sr-only">{t('rota.daySheet.nextDay', { weekday: formatLongWeekday(next) })}</span>
          <span aria-hidden="true">{formatShortWeekday(next)} ›</span>
        </Button>
      )}
    </DayButtonsFooter>
  );
}
