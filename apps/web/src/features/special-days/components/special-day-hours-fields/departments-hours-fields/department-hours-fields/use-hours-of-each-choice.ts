import {
  departmentFormHours,
  isLocalDate,
  specialDayHours,
  weekdayOf,
  type Department,
  type OpeningPeriod,
  type SpecialDayForm,
} from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import {
  chosenPeriods,
  periodsText,
} from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';

export type DepartmentHoursChoice = SpecialDayForm['departments'][number]['hours'];

export function useHoursOfEachChoice(venueId: string, department: Department, index: number) {
  const { t } = useTranslation();
  const { control } = useFormContext<SpecialDayForm>();
  const [date, everyDepartmentHours, everyDepartmentPeriods, ownPeriods] = useWatch({
    control,
    name: ['date', 'hours', 'periods', `departments.${index}.periods`],
  });
  const { data: openingHours } = useSuspenseQuery(openingHoursQuery({ venueId, departmentId: department.id }));
  const closed = t('specialDays.closed');

  function openOrClosed(periods: OpeningPeriod[]) {
    return periods.length > 0 ? periodsText(t, periods) : closed;
  }

  const usualPeriods = isLocalDate(date)
    ? (openingHours.days.find(({ weekday }) => weekday === weekdayOf(date))?.periods ?? [])
    : null;
  const everyDepartment =
    everyDepartmentHours === specialDayHours.closed ? closed : periodsText(t, chosenPeriods(everyDepartmentPeriods));

  return {
    [departmentFormHours.sameAsEveryDepartment]: everyDepartment,
    [departmentFormHours.usual]: usualPeriods ? openOrClosed(usualPeriods) : '',
    [departmentFormHours.closed]: '',
    [departmentFormHours.open]: periodsText(t, chosenPeriods(ownPeriods)),
  } satisfies Record<DepartmentHoursChoice, string>;
}
