import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function usePhoneHoursText({ targetHours: target, maximumHours: maximum }: StaffMember): string {
  const { t } = useTranslation();

  if (target !== null && maximum !== null) {
    return t('staff.onPhone.hours.targetAndMaximum', { target, maximum });
  }
  if (target !== null) {
    return t('staff.onPhone.hours.targetOnly', { target });
  }
  if (maximum !== null) {
    return t('staff.onPhone.hours.maximumOnly', { maximum });
  }
  return t('staff.onPhone.hours.none');
}
