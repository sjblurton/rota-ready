import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { usePartDayTimes } from '@/features/rota/components/rota-page/use-part-day-times/use-part-day-times';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

export function useUnavailableDayLabel() {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const partDayTimes = usePartDayTimes(isPhone ? 'untilFrom' : 'beforeAfter');
  return ({ allDay, everyWeek }: UnavailableDay) =>
    allDay
      ? t('rota.unavailableDay.allDay')
      : t('rota.unavailableDay.partDayLabel', { times: partDayTimes(everyWeek) });
}
