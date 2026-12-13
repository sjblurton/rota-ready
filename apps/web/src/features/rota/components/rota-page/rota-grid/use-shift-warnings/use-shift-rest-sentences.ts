import { formatDate, otherShiftComes, restRule, type RestWarning } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

type DailyRestWarning = Extract<RestWarning, { rule: typeof restRule.daily_rest }>;

function dailyRestWarningsOn(restWarnings: RestWarning[], shiftId: string): DailyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.daily_rest && warning.shiftId === shiftId ? [warning] : [],
  );
}

function useDailyRestSentence(timeZone: string) {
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
    const comesBefore = warning.otherShiftComes === otherShiftComes.before;
    return otherShift.department === null
      ? t(comesBefore ? 'rota.restWarning.before' : 'rota.restWarning.after', values)
      : t(comesBefore ? 'rota.restWarning.beforeInDepartment' : 'rota.restWarning.afterInDepartment', {
          ...values,
          department: otherShift.department,
        });
  };
}

export function useShiftRestSentences(rotaRef: RotaRef, shiftId: string): string[] {
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const dailyRestSentence = useDailyRestSentence(timeZone);
  return dailyRestWarningsOn(restWarnings, shiftId).map(dailyRestSentence);
}
