import type { TFunction } from 'i18next';

const MINUTES_PER_HOUR = 60;

export function lengthLabel(t: TFunction, lengthMinutes: number): string {
  const hours = Math.floor(lengthMinutes / MINUTES_PER_HOUR);
  const minutes = lengthMinutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return t('lengthLabel.minutes', { minutes });
  }
  if (minutes === 0) {
    return t('lengthLabel.hours', { hours });
  }
  return t('lengthLabel.hoursAndMinutes', { hours, minutes });
}
