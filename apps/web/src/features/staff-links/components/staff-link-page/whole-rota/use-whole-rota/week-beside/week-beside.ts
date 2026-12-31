import { addDays } from '@rota-ready/shared';

type WeekBesideArguments = { chosenWeek: string | undefined; thisWeekStart: string; weeks: number };

export function weekBeside({ chosenWeek, thisWeekStart, weeks }: WeekBesideArguments) {
  const from = chosenWeek && chosenWeek > thisWeekStart ? chosenWeek : thisWeekStart;
  const to = addDays(from, weeks * 7);
  return to > thisWeekStart ? to : thisWeekStart;
}
