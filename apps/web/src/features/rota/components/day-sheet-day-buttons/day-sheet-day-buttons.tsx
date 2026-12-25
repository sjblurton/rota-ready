import { formatLongWeekday, formatShortWeekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { DayButtonsFooter } from './day-buttons-footer/day-buttons-footer';
import { useDayButtons } from './use-day-buttons';

interface DaySheetDayButtonsProps {
  days: RotaDay[];
  date: string;
  onDateChange: (date: string) => void;
}

export function DaySheetDayButtons({ days, date, onDateChange }: DaySheetDayButtonsProps) {
  const { t } = useTranslation();
  const { previous, next, hasPreviousDay, hasNextDay, previousButtonRef, nextButtonRef, showPrevious, showNext } =
    useDayButtons({ days, date, onDateChange });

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
