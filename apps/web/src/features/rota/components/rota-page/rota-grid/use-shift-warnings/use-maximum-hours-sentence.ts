import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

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
  const others = new Intl.ListFormat(i18n.language).format(
    warning.otherDepartments.map(({ department, minutes }) =>
      t('rota.maximumHoursWarning.inDepartment', { worked: duration(minutes), department }),
    ),
  );
  return t('rota.maximumHoursWarning.shiftWithOtherDepartments', { ...values, others });
}
