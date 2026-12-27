import { dailyRestBreaches, otherShiftComes, restRule } from '@rota-ready/shared';
import type { DailyRestWarning } from '@/features/rota/components/rota-page/rota-grid/use-daily-rest-sentence/use-daily-rest-sentence';

export type WorkedShift = DailyRestWarning['otherShift'];

type DailyRestWarningsOfTimesArguments = {
  shiftId: string;
  times: { startsAt: Date; endsAt: Date };
  others: WorkedShift[];
};

export function dailyRestWarningsOfTimes({
  shiftId,
  times,
  others,
}: DailyRestWarningsOfTimesArguments): DailyRestWarning[] {
  const chosen = { ...times, other: null };
  const timeline = others.map((other) => ({
    startsAt: new Date(other.startsAt),
    endsAt: new Date(other.endsAt),
    other,
  }));
  const hasOverlap = timeline.some(({ startsAt, endsAt }) => startsAt < chosen.endsAt && endsAt > chosen.startsAt);
  if (hasOverlap) {
    return [];
  }
  return dailyRestBreaches<{ startsAt: Date; endsAt: Date; other: WorkedShift | null }>([...timeline, chosen]).flatMap(
    ({ before, after, restMinutes }): DailyRestWarning[] => {
      const warning = { rule: restRule.daily_rest, shiftId, restMinutes };
      if (after === chosen && before.other) {
        return [{ ...warning, otherShiftComes: otherShiftComes.before, otherShift: before.other }];
      }
      if (before === chosen && after.other) {
        return [{ ...warning, otherShiftComes: otherShiftComes.after, otherShift: after.other }];
      }
      return [];
    },
  );
}
