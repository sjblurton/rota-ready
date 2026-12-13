import { restRule, type RestWarning } from '@rota-ready/shared';

type WeeklyRestWarning = Extract<RestWarning, { rule: typeof restRule.weekly_rest }>;

export function weeklyRestWarningsOf(restWarnings: RestWarning[], staffMemberId: string): WeeklyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.weekly_rest && warning.staffMemberId === staffMemberId ? [warning] : [],
  );
}
