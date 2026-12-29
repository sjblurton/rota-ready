import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function PhoneFormDescription() {
  const { t } = useTranslation();
  if (!usePhoneLayout()) {
    return null;
  }

  return <p className="text-sm text-muted-foreground">{t('specialDays.form.description')}</p>;
}
