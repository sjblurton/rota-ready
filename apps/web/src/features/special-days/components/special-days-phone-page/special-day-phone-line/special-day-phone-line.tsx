import { departmentHours, type Department, type SpecialDay } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { PhoneLine } from '@/components/phone-line/phone-line';
import { EditSpecialDayForm } from '@/features/special-days/components/edit-special-day-form/edit-special-day-form';
import { useIsSavingSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { openText } from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';
import { specialDayKeptPeriods } from '@/features/special-days/utils/special-day-kept-periods/special-day-kept-periods';
import { shownDateOf } from '@/features/special-days/utils/special-day-shown-date/special-day-shown-date';

function headingOf(t: TFunction, specialDay: SpecialDay): string {
  const date = shownDateOf(specialDay);
  if (specialDay.followsBankHoliday) {
    return t('specialDays.onPhone.everyYearOn', { date, title: specialDay.followsBankHoliday.title });
  }
  return specialDay.repeatsEveryYear ? t('specialDays.onPhone.everyYear', { date }) : date;
}

function departmentText(t: TFunction, choice: SpecialDay['departments'][number], department: string): string {
  if (choice.hours === departmentHours.usual) {
    return t('specialDays.departmentUsual', { department });
  }
  if (choice.hours === departmentHours.closed) {
    return t('specialDays.departmentClosed', { department });
  }
  return t('specialDays.onPhone.departmentOpen', {
    department,
    periods: choice.periods.map((period) => t('openingHours.onPhone.period', period)).join(', '),
  });
}

function keptHoursText(t: TFunction, periods: SpecialDay['periods']): string {
  return periods.length === 0 ? t('specialDays.closed') : openText(t, periods);
}

function summaryOf(t: TFunction, specialDay: SpecialDay, departments: Department[]): string {
  const keptPeriods = specialDayKeptPeriods(specialDay, departments);
  const differing = departments.flatMap(({ id, name }) => {
    const choice = specialDay.departments.find(({ departmentId }) => departmentId === id);
    return choice ? [departmentText(t, choice, name)] : [];
  });
  return [specialDay.note, keptPeriods && keptHoursText(t, keptPeriods), ...differing].filter(Boolean).join('. ');
}

interface SpecialDayPhoneLineProps {
  venueId: string;
  specialDay: SpecialDay;
  departments: Department[];
}

export function SpecialDayPhoneLine({ venueId, specialDay, departments }: SpecialDayPhoneLineProps) {
  const { t } = useTranslation();
  const isSaving = useIsSavingSpecialDay(venueId);

  return (
    <PhoneLine
      heading={headingOf(t, specialDay)}
      summary={summaryOf(t, specialDay, departments)}
      title={t('specialDays.onPhone.title')}
      isSaving={isSaving}
    >
      {(close) => <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={close} />}
    </PhoneLine>
  );
}
