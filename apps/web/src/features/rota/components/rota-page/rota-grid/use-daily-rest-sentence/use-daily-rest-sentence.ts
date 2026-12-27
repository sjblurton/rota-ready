import { formatDate, otherShiftComes, restRule, type RestWarning } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

export type DailyRestWarning = Extract<RestWarning, { rule: typeof restRule.daily_rest }>;

export function useDailyRestSentence(timeZone: string) {
  const { t } = useTranslation();
  const restDuration = useDurationText();
  const shiftTimes = useShiftTimesFormat(timeZone);
  return (warning: DailyRestWarning) => {
    const { otherShift } = warning;
    const values = {
      rest: restDuration(warning.restMinutes),
      day: formatDate(new Date(otherShift.startsAt), { timeZone }),
      times: shiftTimes.times(otherShift),
    };
    const isBefore = warning.otherShiftComes === otherShiftComes.before;
    return otherShift.department === null
      ? t(isBefore ? 'rota.restWarning.before' : 'rota.restWarning.after', values)
      : t(isBefore ? 'rota.restWarning.beforeInDepartment' : 'rota.restWarning.afterInDepartment', {
          ...values,
          department: otherShift.department,
        });
  };
}
