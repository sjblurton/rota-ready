import { openingPeriodSchema, type OpeningPeriod } from '@rota-ready/shared';
import type { TFunction } from 'i18next';

export function periodsText(t: TFunction, periods: OpeningPeriod[]): string {
  return periods.map((period) => t('openingHours.period', period)).join(', ');
}

export function chosenPeriods(periods: unknown[]): OpeningPeriod[] {
  return periods.flatMap((period) => {
    const chosen = openingPeriodSchema.safeParse(period);
    return chosen.success ? [chosen.data] : [];
  });
}
