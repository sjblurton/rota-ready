import { useTranslation } from 'react-i18next';
import { departmentHoursList } from '../department-hours-list/department-hours-list';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';

export function useMaximumHoursSentence(rotaRef: RotaRef, staffMemberId: string): string | null {
  const { t, i18n } = useTranslation();
  const { maximumHoursWarnings } = useRotaWeek(rotaRef);
  const duration = useDurationText();
  const warning = maximumHoursWarnings.find((each) => each.staffMemberId === staffMemberId);
  if (!warning) {
    return null;
  }
  const values = { worked: duration(warning.workedMinutes), maximum: duration(warning.maximumMinutes) };
  if (warning.otherDepartments.length === 0) {
    return t('rota.maximumHoursWarning.shift', values);
  }
  const others = departmentHoursList(warning.otherDepartments, { t, language: i18n.language, duration });
  return t('rota.maximumHoursWarning.shiftWithOtherDepartments', { ...values, others });
}
