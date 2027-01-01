import { minutesWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useHoursDuration } from '../../../../hours-duration/hours-duration';

type UseOtherDepartmentHoursArguments = { rotaRef: RotaRef; staffMemberId: string };

export function useOtherDepartmentHours({ rotaRef, staffMemberId }: UseOtherDepartmentHoursArguments) {
  const { t, i18n } = useTranslation();
  const duration = useHoursDuration();
  const { otherDepartmentShifts } = useRotaWeek(rotaRef);
  const theirs = otherDepartmentShifts.filter((shift) => shift.staffMemberId === staffMemberId);
  if (theirs.length === 0) {
    return null;
  }
  const departments = [...new Set(theirs.map(({ department }) => department))];
  const others = departments.map((department) => {
    const inDepartment = theirs
      .filter((shift) => shift.department === department)
      .map(({ startsAt, endsAt }) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) }));
    const minutes = minutesWorked(inDepartment);
    return t('rota.maximumHoursWarning.inDepartment', { worked: duration(minutes), department });
  });
  return t('rota.staffPanel.thisWeek.notListed', { others: new Intl.ListFormat(i18n.language).format(others) });
}
