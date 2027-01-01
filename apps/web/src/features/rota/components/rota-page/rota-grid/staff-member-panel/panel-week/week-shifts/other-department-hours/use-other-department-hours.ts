import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { departmentHoursList } from '../../../../department-hours-list/department-hours-list';
import { useHoursDuration } from '../../../../hours-duration/hours-duration';
import { hoursByDepartment } from './hours-by-department';

type UseOtherDepartmentHoursArguments = { rotaRef: RotaRef; staffMemberId: string };

export function useOtherDepartmentHours({ rotaRef, staffMemberId }: UseOtherDepartmentHoursArguments) {
  const { t, i18n } = useTranslation();
  const duration = useHoursDuration();
  const { otherDepartmentShifts } = useRotaWeek(rotaRef);
  const theirs = hoursByDepartment(otherDepartmentShifts, staffMemberId);
  if (theirs.length === 0) {
    return null;
  }
  const others = departmentHoursList(theirs, { t, language: i18n.language, duration });
  return t('rota.staffPanel.thisWeek.notListed', { others });
}
