import {
  departmentFormHours,
  specialDayHours,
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
  openText,
  periodsText,
} from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { usualPeriodsOn } from './usual-periods-on';

export type DepartmentHoursChoice = SpecialDayForm['departments'][number]['hours'];

function useWatchedHours(index: number) {
  const { control } = useFormContext<SpecialDayForm>();
  const [date, everyDepartmentHours, everyDepartmentPeriods, ownPeriods] = useWatch({
    control,
    name: ['date', 'hours', 'periods', `departments.${index}.periods`],
  });
  return { date, everyDepartmentHours, everyDepartmentPeriods, ownPeriods };
}

type UseUsualPeriodsArguments = { venueId: string; departmentId: string; date: string };

function useUsualPeriods({ venueId, departmentId, date }: UseUsualPeriodsArguments) {
  const { data: openingHours } = useSuspenseQuery(openingHoursQuery({ venueId, departmentId }));
  return usualPeriodsOn(openingHours, date);
}

export function useHoursOfEachChoice(venueId: string, department: Department, index: number) {
  const { t } = useTranslation();
  const { date, everyDepartmentHours, everyDepartmentPeriods, ownPeriods } = useWatchedHours(index);
  const usualPeriods = useUsualPeriods({ venueId, departmentId: department.id, date });
  const closed = t('specialDays.closed');
  const hoursText = usePhoneLayout() ? openText : periodsText;

  function textOf(periods: OpeningPeriod[]) {
    return periods.length > 0 ? hoursText(t, periods) : '';
  }

  function openOrClosed(periods: OpeningPeriod[]) {
    return textOf(periods) || closed;
  }

  const everyDepartment =
    everyDepartmentHours === specialDayHours.closed ? closed : textOf(chosenPeriods(everyDepartmentPeriods));

  return {
    [departmentFormHours.sameAsEveryDepartment]: everyDepartment,
    [departmentFormHours.usual]: usualPeriods ? openOrClosed(usualPeriods) : '',
    [departmentFormHours.closed]: '',
    [departmentFormHours.open]: textOf(chosenPeriods(ownPeriods)),
  } satisfies Record<DepartmentHoursChoice, string>;
}
