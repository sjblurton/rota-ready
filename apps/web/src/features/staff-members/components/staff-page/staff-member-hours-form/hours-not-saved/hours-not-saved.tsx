import { useTranslation } from 'react-i18next';

export function HoursNotSaved() {
  const { t } = useTranslation();
  return (
    <p role="alert" className="text-sm text-destructive">
      {t('staff.hours.notSaved')}
    </p>
  );
}
