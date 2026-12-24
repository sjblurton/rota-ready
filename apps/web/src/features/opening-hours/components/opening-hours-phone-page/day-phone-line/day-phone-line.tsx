import type { Weekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useIsSavingOpeningHours } from '@/features/opening-hours/queries/opening-hours-mutations/opening-hours-mutations';
import { useOpeningDay } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { PhoneLine } from '@/components/phone-line/phone-line';
import { DayPhoneFormWithShiftNeeds } from './day-phone-form-with-shift-needs/day-phone-form-with-shift-needs';
import { DayPhoneForm } from './day-phone-form/day-phone-form';

type DayPhoneLineProps = {
  department: DepartmentRef;
  departmentName: string | null;
  weekday: Weekday;
  hasShiftNeeds: boolean;
};

export function DayPhoneLine({ department, departmentName, weekday, hasShiftNeeds }: DayPhoneLineProps) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const isSaving = useIsSavingOpeningHours(department);
  const weekdayName = t(`openingHours.weekday.${weekday}`);
  const hours = periods.map((period) => t('openingHours.onPhone.period', period)).join(', ');

  return (
    <PhoneLine
      heading={weekdayName}
      summary={hours || t('openingHours.onPhone.closed')}
      title={
        departmentName === null
          ? weekdayName
          : t('openingHours.onPhone.dayTitle', { weekday: weekdayName, department: departmentName })
      }
      isSaving={isSaving}
    >
      {(close) =>
        hasShiftNeeds ? (
          <DayPhoneFormWithShiftNeeds department={department} weekday={weekday} onDone={close} />
        ) : (
          <DayPhoneForm department={department} weekday={weekday} shiftNeeds={null} onDone={close} />
        )
      }
    </PhoneLine>
  );
}
