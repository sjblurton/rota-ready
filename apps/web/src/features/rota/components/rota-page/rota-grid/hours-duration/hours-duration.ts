import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

const MINUTES_PER_HOUR = 60;

export function useHoursDuration() {
  const { t } = useTranslation();
  const durationText = useDurationText();
  return (minutes: number) =>
    minutes > 0 && minutes < MINUTES_PER_HOUR ? t('rota.hours.minutesOnly', { minutes }) : durationText(minutes);
}
