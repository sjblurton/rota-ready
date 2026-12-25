import { useTranslation } from 'react-i18next';
import type { RotaSpecialDay } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { dayAboutParts, type DayAboutPart } from './day-about-parts/day-about-parts';

type DayAboutProps = { day: RotaDay | undefined; specialDay: RotaSpecialDay | undefined };

export function DayAbout({ day, specialDay }: DayAboutProps) {
  const { t } = useTranslation();
  const parts = dayAboutParts({ day, specialDay });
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
