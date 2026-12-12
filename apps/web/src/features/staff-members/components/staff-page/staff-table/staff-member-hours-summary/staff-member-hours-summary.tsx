import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function useStaffMemberHoursText(staffMember: StaffMember): { text: string; isSet: boolean } {
  const { t } = useTranslation();
  const { targetHours: target, maximumHours: maximum } = staffMember;
  if (target !== null && maximum !== null) {
    return { text: t('staff.hours.targetAndMaximum', { target, maximum }), isSet: true };
  }
  if (target !== null) return { text: t('staff.hours.targetOnly', { target }), isSet: true };
  if (maximum !== null) return { text: t('staff.hours.maximumOnly', { maximum }), isSet: true };
  return { text: t('staff.hours.none'), isSet: false };
}

export function StaffMemberHoursSummary({ staffMember }: { staffMember: StaffMember }) {
  const { text, isSet } = useStaffMemberHoursText(staffMember);
  return isSet ? <>{text}</> : <span className="text-muted-foreground">{text}</span>;
}
