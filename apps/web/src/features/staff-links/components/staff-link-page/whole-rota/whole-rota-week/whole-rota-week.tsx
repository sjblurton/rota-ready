import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WeekArrowButton } from './week-arrow-button/week-arrow-button';

interface WholeRotaWeekProps {
  range: string;
  onPrevious: (() => void) | undefined;
  onNext: () => void;
}

export function WholeRotaWeek({ range, onPrevious, onNext }: WholeRotaWeekProps) {
  const { t } = useTranslation();

  return (
    <div className="-mx-(--page-gutter) flex min-h-13 items-center justify-between gap-1 px-1.5">
      <WeekArrowButton label={t('rota.previousWeek')} icon={ChevronLeft} onPress={onPrevious} />
      <h2 aria-live="polite" className="flex-1 text-center text-xl leading-tight font-bold text-balance">
        {range}
      </h2>
      <WeekArrowButton label={t('rota.nextWeek')} icon={ChevronRight} onPress={onNext} />
    </div>
  );
}
