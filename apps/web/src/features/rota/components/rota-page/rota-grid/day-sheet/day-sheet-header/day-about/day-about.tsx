import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaGridData } from '../../../use-rota-grid-data/use-rota-grid-data';
import { dayAboutParts, type DayAboutPart } from './day-about-parts/day-about-parts';

type DayAboutProps = { rotaRef: RotaRef; today: string; date: string };

export function DayAbout({ rotaRef, today, date }: DayAboutProps) {
  const { t } = useTranslation();
  const { days, specialDays } = useRotaGridData({ rotaRef, today });
  const parts = dayAboutParts({
    day: days.find((each) => each.date === date),
    specialDay: specialDays.find((each) => each.date === date),
  });
  if (parts.length === 0) {
    return null;
  }

  function wordsFor(part: DayAboutPart) {
    switch (part.kind) {
      case 'today': {
        return t('rota.day.today');
      }
      case 'bankHoliday': {
        return t('rota.day.bankHoliday', { title: part.title });
      }
      case 'specialDay': {
        const name = part.name ?? t('rota.daySheet.specialDay');
        if (part.changedPeriods.length === 0) {
          return name;
        }
        const periods = part.changedPeriods.map((period) => t('openingHours.period', period)).join(', ');
        return t('rota.daySheet.specialDayOpen', { name, periods });
      }
      case 'closed': {
        return t('rota.day.closed');
      }
    }
  }

  return <span className="block font-medium text-foreground">{parts.map(wordsFor).join(' · ')}</span>;
}
