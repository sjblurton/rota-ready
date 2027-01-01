import type { MaximumHoursWarning } from '@rota-ready/shared';
import type { TFunction } from 'i18next';

type DepartmentHoursListArguments = { t: TFunction; language: string; duration: (minutes: number) => string };

export function departmentHoursList(
  departmentHours: MaximumHoursWarning['otherDepartments'],
  { t, language, duration }: DepartmentHoursListArguments,
) {
  return new Intl.ListFormat(language).format(
    departmentHours.map(({ department, minutes }) =>
      t('rota.maximumHoursWarning.inDepartment', { worked: duration(minutes), department }),
    ),
  );
}
