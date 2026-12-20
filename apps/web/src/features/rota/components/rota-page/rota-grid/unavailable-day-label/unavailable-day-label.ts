import { useTranslation } from 'react-i18next';
import { usePartDayTimes } from '@/features/rota/components/rota-page/use-part-day-times/use-part-day-times';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

export function useUnavailableDayLabel() {
  const { t } = useTranslation();
  const partDayTimes = usePartDayTimes();
  return ({ allDay, everyWeek }: UnavailableDay) =>
    allDay
      ? t('rota.unavailableDay.allDay')
      : t('rota.unavailableDay.partDayLabel', { times: partDayTimes(everyWeek) });
}
