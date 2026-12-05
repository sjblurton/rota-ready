import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function StaffMemberHoursSummary({ staffMember }: { staffMember: StaffMember }) {
  const { t } = useTranslation();
  const { targetHours: target, maximumHours: maximum } = staffMember;
  if (target !== null && maximum !== null) return <>{t('staff.hours.targetAndMaximum', { target, maximum })}</>;
  if (target !== null) return <>{t('staff.hours.targetOnly', { target })}</>;
  if (maximum !== null) return <>{t('staff.hours.maximumOnly', { maximum })}</>;
  return <span className="text-muted-foreground">{t('staff.hours.none')}</span>;
}
