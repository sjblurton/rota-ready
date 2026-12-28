import { formatDate, otherShiftComes, restRule, type RestWarning, type ShortRest } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';

type DailyRestWarning = Extract<RestWarning, { rule: typeof restRule.daily_rest }>;

export function dailyRestWarningsOn(restWarnings: RestWarning[], shiftId: string): DailyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.daily_rest && warning.shiftId === shiftId ? [warning] : [],
  );
}

export function useDailyRestSentence(timeZone: string) {
  const { t } = useTranslation();
  const restDuration = useDurationText();
  const shiftTimes = useShiftTimesFormat(timeZone);
  return (warning: ShortRest) => {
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

export function useShiftRestSentences(rotaRef: RotaRef, shiftId: string): string[] {
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const dailyRestSentence = useDailyRestSentence(timeZone);
  return dailyRestWarningsOn(restWarnings, shiftId).map(dailyRestSentence);
}
