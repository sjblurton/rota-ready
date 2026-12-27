import { restRule, type RestWarning } from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  useDailyRestSentence,
  type DailyRestWarning,
} from '@/features/rota/components/rota-page/rota-grid/use-daily-rest-sentence/use-daily-rest-sentence';

function dailyRestWarningsOn(restWarnings: RestWarning[], shiftId: string): DailyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.daily_rest && warning.shiftId === shiftId ? [warning] : [],
  );
}

export function useShiftRestSentences(rotaRef: RotaRef, shiftId: string): string[] {
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const dailyRestSentence = useDailyRestSentence(timeZone);
  return dailyRestWarningsOn(restWarnings, shiftId).map(dailyRestSentence);
}
