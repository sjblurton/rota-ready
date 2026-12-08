import { useTranslation } from 'react-i18next';

const MINUTES_PER_HOUR = 60;

export function useDurationText() {
  const { t } = useTranslation();
  return (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    return minutes === 0
      ? t('rota.restWarning.hours', { hours })
      : t('rota.restWarning.hoursAndMinutes', { hours, minutes });
  };
}
